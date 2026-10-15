import { NumberAttr } from './NumberAttr.js';
import { ShapeConfig } from './ShapeConfig.js';
import type { Geometry, StyleConfig } from './ShapeConfig.js';
export interface EllipseConfigValues extends StyleConfig {
  readonly cx?: number | null;
  readonly cy?: number | null;
  readonly rx?: number | null;
  readonly ry?: number | null;
}
export class EllipseConfig extends ShapeConfig {
  readonly kind = 'ellipse';
  readonly cx: NumberAttr;
  readonly cy: NumberAttr;
  readonly rx: NumberAttr;
  readonly ry: NumberAttr;
  protected readonly xKeys = ['cx'] as const;
  protected readonly yKeys = ['cy'] as const;
  protected readonly dimensions = ['rx', 'ry'] as const;
  constructor(values: EllipseConfigValues = {}) {
    super(values);
    this.cx = new NumberAttr('cx', values.cx ?? null);
    this.cy = new NumberAttr('cy', values.cy ?? null);
    this.rx = new NumberAttr('rx', values.rx ?? null);
    this.ry = new NumberAttr('ry', values.ry ?? null);
  }

  geometryAttrs() {
    return [this.cx, this.cy, this.rx, this.ry];
  }
  protected recreate(geometry: Geometry, style: StyleConfig): EllipseConfig {
    return new EllipseConfig({
      cx: geometry.cx,
      cy: geometry.cy,
      rx: geometry.rx,
      ry: geometry.ry,
      ...style,
    });
  }
}
