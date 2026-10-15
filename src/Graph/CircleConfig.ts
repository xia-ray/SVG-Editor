import { NumberAttr } from './NumberAttr.js';
import { ShapeConfig } from './ShapeConfig.js';
import type { Geometry, StyleConfig } from './ShapeConfig.js';
export interface CircleConfigValues extends StyleConfig {
  readonly cx?: number | null;
  readonly cy?: number | null;
  readonly r?: number | null;
}
export class CircleConfig extends ShapeConfig {
  readonly kind = 'circle';
  readonly cx: NumberAttr;
  readonly cy: NumberAttr;
  readonly r: NumberAttr;
  protected readonly xKeys = ['cx'] as const;
  protected readonly yKeys = ['cy'] as const;
  protected readonly dimensions = ['r'] as const;
  constructor(values: CircleConfigValues = {}) {
    super(values);
    this.cx = new NumberAttr('cx', values.cx ?? null);
    this.cy = new NumberAttr('cy', values.cy ?? null);
    this.r = new NumberAttr('r', values.r ?? null);
  }

  geometryAttrs() {
    return [this.cx, this.cy, this.r];
  }
  protected recreate(geometry: Geometry, style: StyleConfig): CircleConfig {
    return new CircleConfig({ cx: geometry.cx, cy: geometry.cy, r: geometry.r, ...style });
  }
}
