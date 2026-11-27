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
  get kind(): string {
    return this.config.kind;
  }
  get isContainer(): boolean {
    return false;
  }
  get tag(): string {
    return this.config.kind;
  }
  /** Core-generated replacement captures all rejection-prone work before commit. */
  private prepareConfig(next: ShapeConfig): () => void {
    const attrs = this.configAttributes(next);
    const content = next.text?.value ?? this.element.children();
    return () => {
      this.config = next;
      this.element.update(attrs, content);
    };
  }
  prepareGeometry(values: Geometry): () => void {
    return this.prepareConfig(this.config.withGeometry(values));
  }
  prepareMove(dx: number, dy: number): () => void {
    return this.prepareConfig(this.config.moved(dx, dy));
  }
  prepareScale(factor: number): () => void {
    return this.prepareConfig(this.config.scaled(factor));
  }
  prepareParent(parentId: string | null): () => void {
    return () => {
      this.parent = parentId;
    };
  }
  get parentId(): string | null {
    return this.parent;
  }
  /** Structural mutations are coordinated by Graph. */
  attachTo(parentId: string | null): void {
    this.parent = parentId;
  }
  get label(): string {
    return `${this.kind}#${this.id}`;
  }
  get treeLabel(): string {
    return `${this.tag}#${this.id}`;
  }
  get creationSummary(): string {
    return `${this.label} created`;
  }
  get childIds(): readonly string[] {
    return [];
  }
  geometryValues(): Geometry {
    return this.config.geometryValues();
  }
  restoreGeometry(values: Geometry): void {
    this.prepareGeometry(values)();
  }
  validateMove(dx: number, dy: number): void {
    this.config.moved(dx, dy);
  }
  move(dx: number, dy: number): void {
    this.prepareMove(dx, dy)();
  }
  validateScale(factor: number): void {
    this.config.scaled(factor);
  }
  scale(factor: number): void {
    this.prepareScale(factor)();
  }
  /** Prepare every rejection-prone step before touching live config or XML. */
  prepareAttributes(
    attributes: readonly ShapeAttr[],
    restore = false,
  ): {
    previous: readonly ShapeAttr[];
    commit: () => void;
  } {
    const next = this.config.withAttributes(attributes, restore);
    const previous = this.config
      .attributes()
      .filter((attr) =>
        attributes.some((input) => input.name === attr.name && (restore || input.value !== null)),
      );
    const attrs = this.configAttributes(next);
    const content = next.text?.value ?? this.element.children();
    return {
      previous,
      commit: () => {
        this.config = next;
        this.element.update(attrs, content);
      },
    };
  }
  applyAttributes(attributes: readonly ShapeAttr[]): readonly ShapeAttr[] {
    const prepared = this.prepareAttributes(attributes);
    prepared.commit();
    return prepared.previous;
  }
  restoreAttributes(attributes: readonly ShapeAttr[]): void {
    this.prepareAttributes(attributes, true).commit();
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
    return this.configAttributes(this.config);
  }
  private configAttributes(config: ShapeConfig): Record<string, string> {
    const attrs: Record<string, string> = {
      ...this.imported,
      id: this.id,
      ...Object.fromEntries(
        Object.entries(config.geometryValues()).map(([key, value]) => [key, String(value)]),
      ),
    };
    if (config.fill.value !== null) attrs.fill = config.fill.value;
    if (config.stroke.value !== null) attrs.stroke = config.stroke.value;
    if (config.strokeWidth.value !== null) attrs['stroke-width'] = String(config.strokeWidth.value);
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
