import { NumberAttr } from './NumberAttr.js';
import { ShapeConfig } from './ShapeConfig.js';
import type { Geometry, StyleConfig } from './ShapeConfig.js';
export interface LineConfigValues extends StyleConfig {
  readonly x1?: number | null;
  readonly y1?: number | null;
  readonly x2?: number | null;
  readonly y2?: number | null;
}
export class LineConfig extends ShapeConfig {
  readonly kind = 'line';
  readonly x1: NumberAttr;
  readonly y1: NumberAttr;
  readonly x2: NumberAttr;
  readonly y2: NumberAttr;
  protected readonly xKeys = ['x1', 'x2'] as const;
  protected readonly yKeys = ['y1', 'y2'] as const;
  protected readonly dimensions = [] as const;
  constructor(values: LineConfigValues = {}) {
    super(values);
    this.x1 = new NumberAttr('x1', values.x1 ?? null);
    this.y1 = new NumberAttr('y1', values.y1 ?? null);
    this.x2 = new NumberAttr('x2', values.x2 ?? null);
    this.y2 = new NumberAttr('y2', values.y2 ?? null);
  }

  geometryAttrs() {
    return [this.x1, this.y1, this.x2, this.y2];
  }
  protected recreate(geometry: Geometry, style: StyleConfig): LineConfig {
    return new LineConfig({
      x1: geometry.x1,
      y1: geometry.y1,
      x2: geometry.x2,
      y2: geometry.y2,
      ...style,
    });
  }
}
