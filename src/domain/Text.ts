import { SvgShape } from './SvgShape.js';
import { XmlElement } from './XmlElement.js';
export class Text extends SvgShape {
  constructor(id: string, geometry: Record<string, number>, private content: string) { super(id, 'text', geometry, ['x'], ['y'], []); }
  override setAttribute(name: string, value: string): void {
    if (name === 'text') this.content = value; else super.setAttribute(name, value);
  }
  override getAttribute(name: string): string | undefined { return name === 'text' ? this.content : super.getAttribute(name); }
  override describe(): string { return `${super.describe()} ${JSON.stringify(this.content)}`; }
  override details(): string { return `${super.details()} text=${JSON.stringify(this.content)}`; }
  override toSvgElement(): XmlElement { return new XmlElement(this.tag, this.attributes(), this.content); }
}
