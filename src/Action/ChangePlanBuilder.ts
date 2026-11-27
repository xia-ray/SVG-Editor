import type { ChangeBuilder } from '../Extension/AttributeHandler.js';
import type { Graph } from '../Graph/Graph.js';
import type { ShapeAttr } from '../Graph/ShapeAttr.js';
import { PreparedChange } from './PreparedChange.js';

/** Accumulates proposals without retaining a live model reference in plugin code. */
export class ChangePlanBuilder implements ChangeBuilder {
  private readonly proposals = new Map<string, ShapeAttr[]>();
  private closed = false;
  set(id: string, attributes: readonly ShapeAttr[]): void {
    if (this.closed) throw new Error('change plan is closed');
    this.proposals.set(id, [...(this.proposals.get(id) ?? []), ...attributes]);
  }
  build(
    graph: Graph,
    restore = false,
  ): {
    change: PreparedChange;
    inverse: readonly { id: string; attributes: readonly ShapeAttr[] }[];
  } {
    this.closed = true;
    const prepared = [...this.proposals].map(([id, attrs]) => ({
      id,
      ...graph.find(id).prepareAttributes(attrs, restore),
    }));
    return {
      change: new PreparedChange(prepared.map((entry) => entry.commit)),
      inverse: prepared.map(({ id, previous }) => ({ id, attributes: previous })),
    };
  }
}
