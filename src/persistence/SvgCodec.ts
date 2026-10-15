import { DOMParser } from '@xmldom/xmldom';
import type { Element as DomElement } from '@xmldom/xmldom';
import { Document } from '../domain/Document.js';
import { Group } from '../domain/Group.js';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { Values } from '../domain/Values.js';
import { XmlElement } from '../domain/XmlElement.js';
import { ImportResult } from './ImportResult.js';

export class SvgCodec {
  constructor(private readonly factory = new ShapeFactory()) {}
  encode(document: Document): string { return '<?xml version="1.0" encoding="UTF-8"?>\n' + document.toSvgElement().serialize() + '\n'; }
  decode(xml: string): ImportResult {
    if (/<!DOCTYPE/i.test(xml)) throw new Error('invalid SVG: document types are not supported');
    const parsed = new DOMParser({ onError: (_level, message) => { throw new Error(`invalid SVG: ${message}`); } }).parseFromString(xml, 'image/svg+xml');
    const root = parsed.documentElement;
    if (!root || root.localName !== 'svg') throw new Error('invalid SVG: expected svg root');
    const warnings: string[] = []; const used = new Set<string>();
    const elements: DomElement[] = [];
    const collect = (element: DomElement): void => {
      if (element.namespaceURI && element.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error(`unsupported SVG namespace: ${element.namespaceURI}`);
      elements.push(element);
      for (let child = element.firstChild; child; child = child.nextSibling) if (child.nodeType === 1) collect(child as DomElement);
    };
    collect(root);
    // Reserve IDs in the entire input before allocating any missing ID.
    for (const element of elements) {
      const id = element.getAttribute('id');
      if (id) { Values.id(id); if (used.has(id)) throw new Error(`id already exists: ${id}`); used.add(id); }
    }
    const counters = new Map<string, number>();
    const readElement = (element: DomElement): XmlElement => {
      const attrs: Record<string, string> = {};
      for (let i = 0; i < element.attributes.length; i++) {
        const attr = element.attributes.item(i)!;
        if (attr.name !== 'xmlns') attrs[attr.name] = attr.value;
      }
      if (!attrs.id) {
        const name = element.localName ?? element.tagName; let index = counters.get(name) ?? 1;
        while (used.has(`${name}${index}`)) index++;
        attrs.id = `${name}${index}`; used.add(attrs.id); counters.set(name, index + 1);
        warnings.push(`warning: assigned id ${attrs.id} to unnamed <${name}>`);
      }
      const children: XmlElement[] = []; let text = '';
      for (let child = element.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 1) children.push(readElement(child as DomElement));
        else if (child.nodeType === 3 || child.nodeType === 4) text += child.nodeValue ?? '';
      }
      return new XmlElement(element.localName ?? element.tagName, attrs, children.length ? children : text);
    };
    const dimension = (name: string, fallback: number): number => Values.positive((root.getAttribute(name) || String(fallback)).replace(/px$/, ''), name);
    const document = new Document(dimension('width', 800), dimension('height', 600));
    for (let i = 0; i < root.attributes.length; i++) {
      const attr = root.attributes.item(i)!;
      if (!['width', 'height', 'xmlns'].includes(attr.name)) document.importRootAttribute(attr.name, attr.value);
    }
    const insert = (element: XmlElement, parentId: string | null): void => {
      const shape = this.factory.fromSvgElement(element);
      if (!(shape instanceof Group) && element.children().length) throw new Error(`unsupported child elements in <${element.name}>`);
      if (shape instanceof Group && element.text().trim()) throw new Error('invalid SVG: text inside group');
      document.insert(shape, parentId);
      for (const child of element.children()) insert(child, shape.id);
    };
    for (let child = root.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 1) insert(readElement(child as DomElement), null);
      else if ((child.nodeType === 3 || child.nodeType === 4) && child.nodeValue?.trim()) throw new Error('invalid SVG: text inside svg root');
    }
    return new ImportResult(document, warnings);
  }
}
