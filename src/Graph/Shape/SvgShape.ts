import type { ShapeAttr } from '../ShapeAttr.js';
import { validateId } from '../validation.js';
import { XmlElement } from '../XmlElement.js';
import type { ShapeConfig, Geometry } from '../ShapeConfig.js';

/** A typed authoritative config and its persistent, derived XML representation. */
export abstract class SvgShape {
  private parent: string | null = null;
  private imported: Record<string, string> = {};
  private config: ShapeConfig;
  protected readonly element: XmlElement;
  protected constructor(
    readonly id: string,
    config: ShapeConfig,
  ) {
    validateId(id);
    this.config = config.resolved();
    this.element = new XmlElement(this.tag, this.attributes(), this.config.text?.value ?? []);
  }
  get tag(): string {
    return this.config.kind;
  }
  get parentId(): string | null {
    return this.parent;
  }
  /** Structural mutations are coordinated by Graph. */
  attachTo(parentId: string | null): void {
    this.parent = parentId;
  }
  get label(): string {
    return `${this.tag}#${this.id}`;
  }
  get childIds(): readonly string[] {
    return [];
  }
  geometryValues(): Geometry {
    return this.config.geometryValues();
  }
  restoreGeometry(values: Geometry): void {
    this.replaceConfig(this.config.withGeometry(values));
  }
  private replaceConfig(config: ShapeConfig): void {
    this.config = config;
    this.element.update(this.attributes(), config.text?.value ?? this.element.children());
  }
  validateMove(dx: number, dy: number): void {
    this.config.moved(dx, dy);
  }
  move(dx: number, dy: number): void {
    this.replaceConfig(this.config.moved(dx, dy));
  }
  validateScale(factor: number): void {
    this.config.scaled(factor);
  }
  scale(factor: number): void {
    this.replaceConfig(this.config.scaled(factor));
  }
  /** Validate the entire change before committing, returning the exact inverse including absence. */
  applyAttributes(attributes: readonly ShapeAttr[]): readonly ShapeAttr[] {
    const next = this.config.withAttributes(attributes);
    const previous = this.config.previous(attributes);
    this.replaceConfig(next);
    return previous;
  }
  restoreAttributes(attributes: readonly ShapeAttr[]): void {
    this.replaceConfig(this.config.withAttributes(attributes, true));
  }
  getAttribute(name: string): string | undefined {
    return name === 'text' && this.tag === 'text'
      ? this.config.text!.value!
      : this.attributes()[name];
  }
  /** Unknown imported attributes remain XML metadata, outside editable config fields. */
  importAttribute(name: string, value: string): void {
    this.imported[name] = value;
    this.element.update(this.attributes());
  }
  attributes(): Record<string, string> {
    const attrs: Record<string, string> = {
      ...this.imported,
      id: this.id,
      ...Object.fromEntries(
        Object.entries(this.config.geometryValues()).map(([key, value]) => [key, String(value)]),
      ),
    };
    if (this.config.fill.value !== null) attrs.fill = this.config.fill.value;
    if (this.config.stroke.value !== null) attrs.stroke = this.config.stroke.value;
    if (this.config.strokeWidth.value !== null)
      attrs['stroke-width'] = String(this.config.strokeWidth.value);
    return attrs;
  }
  /** Compact geometry for tree output; specialized shapes override their notation. */
  protected geometrySummary(): string {
    return Object.entries(this.geometryValues())
      .map(([key, value]) => `${key}=${value}`)
      .join(' ');
  }
  private otherAttributes(): string {
    const geometry = this.geometryValues();
    return Object.entries(this.attributes())
      .filter(([key]) => key !== 'id' && !Object.hasOwn(geometry, key))
      .map(([key, value]) => `${key}=${value}`)
      .join(' ');
  }
  summary(): string {
    return [this.geometrySummary(), this.otherAttributes()].filter(Boolean).join(' ');
  }
  describe(): string {
    const summary = this.summary();
    return summary ? `${this.label}  ${summary}` : this.label;
  }
  /** Full attribute names, with geometry, styles/metadata and text on separate lines. */
  details(): string {
    return [
      Object.entries(this.geometryValues())
        .map(([key, value]) => `${key}=${value}`)
        .join(' '),
      this.otherAttributes(),
      this.config.text ? `text=${JSON.stringify(this.config.text.value)}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }
  toSvgElement(): XmlElement {
    return this.element;
  }
}
