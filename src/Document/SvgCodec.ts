import { DOMParser } from '@xmldom/xmldom';
import type { Element as DomElement } from '@xmldom/xmldom';
import { Graph } from '../Graph/Graph.js';
import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import type { DetachedSubtree } from '../Extension/ShapeProvider.js';
import { shapeFromSvgElement } from '../Graph/ShapeFactory.js';
import { positiveNumber, validateId } from '../Graph/validation.js';
import { XmlElement } from '../Graph/XmlElement.js';
import type { ImportResult } from './ImportResult.js';

/** Serialize from the persistent XML tree, reusing unchanged subtree caches. */
export function encodeSvg(graph: Graph): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + graph.toSvgElement().serialize() + '\n';
}
/** Validate an SVG into a new graph; callers install it only after the entire import succeeds. */
export function decodeSvg(xml: string, registry: ExtensionRegistry): ImportResult {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('invalid SVG: document types are not supported');
  const parsed = new DOMParser({
    onError: (_level, message) => {
      throw new Error(`invalid SVG: ${message}`);
    },
  }).parseFromString(xml, 'image/svg+xml');
  const root = parsed.documentElement;
  if (!root || root.localName !== 'svg') throw new Error('invalid SVG: expected svg root');
  const warnings: string[] = [];
  const used = new Set<string>();
  const elements: DomElement[] = [];
  const collect = (element: DomElement): void => {
    if (element.namespaceURI && element.namespaceURI !== 'http://www.w3.org/2000/svg')
      throw new Error(`unsupported SVG namespace: ${element.namespaceURI}`);
    elements.push(element);
    for (let child = element.firstChild; child; child = child.nextSibling)
      if (child.nodeType === 1) collect(child as DomElement);
  };
  collect(root);
  // Reserve IDs in the entire input before allocating any missing ID.
  for (const element of elements) {
    const id = element.getAttribute('id');
    if (id) {
      validateId(id);
      if (used.has(id)) throw new Error(`id already exists: ${id}`);
      used.add(id);
    }
  }
  const counters = new Map<string, number>();
  const readElement = (element: DomElement): XmlElement => {
    const attrs: Record<string, string> = {};
    for (let i = 0; i < element.attributes.length; i++) {
      const attr = element.attributes.item(i)!;
      if (attr.name !== 'xmlns') attrs[attr.name] = attr.value;
    }
    if (!attrs.id) {
      const name = element.localName ?? element.tagName;
      let index = counters.get(name) ?? 1;
      while (used.has(`${name}${index}`)) index++;
      attrs.id = `${name}${index}`;
      used.add(attrs.id);
      counters.set(name, index + 1);
      warnings.push(`warning: assigned id ${attrs.id} to unnamed <${name}>`);
    }
    const children: XmlElement[] = [];
    let text = '';
    for (let child = element.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 1) children.push(readElement(child as DomElement));
      else if (child.nodeType === 3 || child.nodeType === 4) text += child.nodeValue ?? '';
    }
    return new XmlElement(
      element.localName ?? element.tagName,
      attrs,
      children.length ? children : text,
    );
  };
  const dimension = (name: string, fallback: number): number =>
    positiveNumber((root.getAttribute(name) || String(fallback)).replace(/px$/, ''), name);
  const graph = new Graph(dimension('width', 800), dimension('height', 600));
  for (let i = 0; i < root.attributes.length; i++) {
    const attr = root.attributes.item(i)!;
    if (!['width', 'height', 'xmlns'].includes(attr.name))
      graph.importRootAttribute(attr.name, attr.value);
  }
  const subtree = (element: XmlElement): DetachedSubtree => {
    const shape = shapeFromSvgElement(element, registry);
    if (!shape.isContainer && element.children().length)
      throw new Error(`unsupported child elements in <${element.name}>`);
    if (shape.isContainer && element.text().trim())
      throw new Error('invalid SVG: text inside group');
    return { shape, children: element.children().map(subtree) };
  };
  for (let child = root.firstChild; child; child = child.nextSibling) {
    if (child.nodeType === 1) graph.insertSubtree(subtree(readElement(child as DomElement)));
    else if ((child.nodeType === 3 || child.nodeType === 4) && child.nodeValue?.trim())
      throw new Error('invalid SVG: text inside svg root');
  }
  return { graph, warnings };
}
