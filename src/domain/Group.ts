import type { Document } from './Document.js';
import { SvgShape } from './SvgShape.js';
import { Values } from './Values.js';
import { XmlElement } from './XmlElement.js';
export class Group extends SvgShape {
  private children: string[] = [];
  private document?: Document;
  constructor(id: string) { super(id, 'g', {}, [], [], []); }
  bind(document: Document): void { this.document = document; }
  override get childIds(): readonly string[] { return [...this.children]; }
  replaceChildren(ids: readonly string[]): void { this.children = [...ids]; }
  override validateMove(dx: number, dy: number): void {
    Values.number(dx); Values.number(dy);
    for (const id of this.children) this.document!.find(id).validateMove(dx, dy);
  }
  override move(dx: number, dy: number): void {
    this.validateMove(dx, dy);
    Values.number(dx); Values.number(dy);
    for (const id of this.children) this.document!.find(id).move(dx, dy);
  }
  override validateScale(factor: number): void {
    Values.positive(factor, "scale factor");
    for (const id of this.children) this.document!.find(id).validateScale(factor);
  }
  override scale(factor: number): void {
    this.validateScale(factor);
    Values.positive(factor, 'scale factor');
    for (const id of this.children) this.document!.find(id).scale(factor);
  }
  override toSvgElement(): XmlElement { return new XmlElement('g', this.attributes(), this.children.map(id => this.document!.find(id).toSvgElement())); }
}
