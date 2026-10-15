import { Values } from './Values.js';
import { XmlElement } from './XmlElement.js';

export abstract class SvgShape {
  private parent: string | null = null;
  private imported: Record<string, string> = {};
  private styles: Record<string, string> = {};
  protected constructor(readonly id: string, readonly tag: string, private geometry: Record<string, number>, private readonly xKeys: readonly string[], private readonly yKeys: readonly string[], private readonly dimensions: readonly string[]) {
    Values.id(id);
    this.geometry = { ...geometry };
    const expected = new Set([...xKeys, ...yKeys, ...dimensions]);
    if (Object.keys(geometry).length !== expected.size || [...expected].some(key => !Object.hasOwn(geometry, key))) throw new Error(`invalid geometry for ${tag}`);
    for (const [key, value] of Object.entries(geometry)) this.validateGeometry(key, value);
  }
  get parentId(): string | null { return this.parent; }
  /** Structural mutations are coordinated exclusively by Document. */
  attachTo(parentId: string | null): void { this.parent = parentId; }
  get label(): string { return `${this.tag}#${this.id}`; }
  get childIds(): readonly string[] { return []; }
  geometryValues(): Record<string, number> { return { ...this.geometry }; }
  private validateGeometry(key: string, value: number): void {
    Values.number(value, key);
    if (this.dimensions.includes(key) && value < 0) throw new Error(`${key} must be non-negative`);
  }
  private movedGeometry(dx: number, dy: number): Record<string, number> {
    Values.number(dx); Values.number(dy);
    const next = { ...this.geometry };
    for (const key of this.xKeys) next[key] = Values.number(next[key]! + dx, key);
    for (const key of this.yKeys) next[key] = Values.number(next[key]! + dy, key);
    return next;
  }
  validateMove(dx: number, dy: number): void { this.movedGeometry(dx, dy); }
  move(dx: number, dy: number): void { this.geometry = this.movedGeometry(dx, dy); }
  private scaledGeometry(factor: number): Record<string, number> {
    Values.positive(factor, 'scale factor');
    const next = Object.fromEntries(Object.entries(this.geometry).map(([key, value]) => [key, Values.number(value * factor, key)]));
    return next;
  }
  validateScale(factor: number): void { this.scaledGeometry(factor); }
  scale(factor: number): void { this.geometry = this.scaledGeometry(factor); }
  getAttribute(name: string): string | undefined { return this.attributes()[name]; }
  unsetStyle(name: string): void { delete this.styles[name]; }
  setAttribute(name: string, value: string): void {
    if (Object.hasOwn(this.geometry, name)) {
      const n = Values.number(value, name); this.validateGeometry(name, n); this.geometry[name] = n;
    } else if (['fill', 'stroke', 'stroke-width'].includes(name)) {
      if (name === 'stroke-width' && Values.number(value, name) < 0) throw new Error('stroke-width must be non-negative');
      this.styles[name] = value;
    } else throw new Error(`unknown attribute: ${name}`);
  }
  importAttribute(name: string, value: string): void {
    if (['fill', 'stroke', 'stroke-width'].includes(name)) this.setAttribute(name, value);
    else this.imported[name] = value;
  }
  attributes(): Record<string, string> {
    return { ...this.imported, id: this.id, ...Object.fromEntries(Object.entries(this.geometry).map(([key, value]) => [key, String(value)])), ...this.styles };
  }
  describe(): string {
    return this.label + '  ' + Object.entries(this.attributes()).filter(([key]) => key !== 'id').map(([key, value]) => `${key}=${value}`).join(' ');
  }
  details(): string {
    return Object.entries(this.attributes()).filter(([key]) => key !== 'id').map(([key, value]) => `${key}=${value}`).join(' ');
  }
  toSvgElement(): XmlElement { return new XmlElement(this.tag, this.attributes()); }
}
