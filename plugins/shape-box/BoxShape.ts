import { ContainerShape, GroupConfig } from '../../src/Extension/index.js';
import type { SvgShape } from '../../src/Extension/index.js';
/** The logical type differs from the interoperable SVG g serialization tag. */
export class BoxShape extends ContainerShape {
  constructor(id: string) {
    super(id, new GroupConfig());
    this.importAttribute('data-kind', 'box');
  }
  override get kind(): string {
    return 'box';
  }
  override get creationSummary(): string {
    return `box#${this.id} created (g#${this.id} + rect#${this.id}-rect + text#${this.id}-label)`;
  }
  override summary(): string {
    return Object.entries(this.attributes())
      .filter(([key]) => key !== 'id' && key !== 'data-kind')
      .map(([key, value]) => `${key}=${value}`)
      .join(' ');
  }
  override validateDissolve(): void {
    throw new Error(`cannot ungroup composite shape: ${this.id}`);
  }
  override validateChildren(children: readonly SvgShape[]): void {
    if (
      !children.some((child) => child.id === `${this.id}-rect` && child.kind === 'rect') ||
      !children.some((child) => child.id === `${this.id}-label` && child.kind === 'text')
    )
      throw new Error(`invalid composite structure: ${this.id}`);
  }
}
