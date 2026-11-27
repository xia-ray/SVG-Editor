import { SvgShape } from './SvgShape.js';
import type { ShapeConfig } from '../ShapeConfig.js';
import type { SvgShape as Shape } from './SvgShape.js';
import { parseNumber, positiveNumber } from '../validation.js';

/** Public composite abstraction; implementations own structural policies. */
export abstract class ContainerShape extends SvgShape {
  private children: string[] = [];
  private resolve?: (id: string) => Shape;
  protected constructor(id: string, config: ShapeConfig) {
    super(id, config);
  }
  override get isContainer(): boolean {
    return true;
  }
  override get childIds(): readonly string[] {
    return [...this.children];
  }
  bind(resolver: { find(id: string): Shape }): void {
    this.resolve = (id) => resolver.find(id);
    this.replaceChildren(this.children);
  }
  /** Precompute XML nodes and attributes before the graph publishes a structure. */
  prepareChildren(children: readonly Shape[], resolver: { find(id: string): Shape }): () => void {
    const ids = children.map((child) => child.id);
    const elements = children.map((child) => child.toSvgElement());
    const attributes = this.attributes();
    return () => {
      this.children = ids;
      this.resolve = (id) => resolver.find(id);
      this.element.update(attributes, elements);
    };
  }
  replaceChildren(ids: readonly string[]): void {
    this.children = [...ids];
    if (this.resolve)
      this.element.update(
        this.attributes(),
        ids.map((id) => this.resolve!(id).toSvgElement()),
      );
  }
  /** Pure policy check, called before live structural edits. */
  validateChildren(_children: readonly Shape[]): void {}
  validateDissolve(): void {}
  override validateMove(dx: number, dy: number): void {
    parseNumber(dx);
    parseNumber(dy);
    this.children.forEach((id) => this.resolve!(id).validateMove(dx, dy));
  }
  override move(dx: number, dy: number): void {
    this.validateMove(dx, dy);
    this.children.forEach((id) => this.resolve!(id).move(dx, dy));
  }
  override validateScale(factor: number): void {
    positiveNumber(factor, 'scale factor');
    this.children.forEach((id) => this.resolve!(id).validateScale(factor));
  }
  override scale(factor: number): void {
    this.validateScale(factor);
    this.children.forEach((id) => this.resolve!(id).scale(factor));
  }
}
