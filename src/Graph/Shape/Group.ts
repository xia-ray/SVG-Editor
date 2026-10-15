import type { Graph } from '../Graph.js';
import { SvgShape } from './SvgShape.js';
import { parseNumber, positiveNumber } from '../validation.js';
import { GroupConfig } from '../GroupConfig.js';
/** Composite shape that resolves ordered child IDs and delegates validated geometry operations. */
export class Group extends SvgShape {
  private children: string[] = [];
  private graph?: Graph;
  constructor(id: string, config = new GroupConfig()) {
    super(id, config);
  }
  bind(graph: Graph): void {
    this.graph = graph;
    this.replaceChildren(this.children);
  }
  override get childIds(): readonly string[] {
    return [...this.children];
  }
  replaceChildren(ids: readonly string[]): void {
    this.children = [...ids];
    if (this.graph)
      this.element.update(
        this.attributes(),
        ids.map((id) => this.graph!.find(id).toSvgElement()),
      );
  }
  override validateMove(dx: number, dy: number): void {
    parseNumber(dx);
    parseNumber(dy);
    for (const id of this.children) this.graph!.find(id).validateMove(dx, dy);
  }
  override move(dx: number, dy: number): void {
    this.validateMove(dx, dy);
    parseNumber(dx);
    parseNumber(dy);
    for (const id of this.children) this.graph!.find(id).move(dx, dy);
  }
  override validateScale(factor: number): void {
    positiveNumber(factor, 'scale factor');
    for (const id of this.children) this.graph!.find(id).validateScale(factor);
  }
  override scale(factor: number): void {
    this.validateScale(factor);
    positiveNumber(factor, 'scale factor');
    for (const id of this.children) this.graph!.find(id).scale(factor);
  }
}
