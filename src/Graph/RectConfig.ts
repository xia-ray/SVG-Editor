import { NumberAttr } from './NumberAttr.js';
import { ShapeConfig } from './ShapeConfig.js';
import type { Geometry, StyleConfig } from './ShapeConfig.js';
export interface RectConfigValues extends StyleConfig {
  readonly x?: number | null;
  readonly y?: number | null;
  readonly width?: number | null;
  readonly height?: number | null;
}
export class RectConfig extends ShapeConfig {
  readonly kind = 'rect';
  readonly x: NumberAttr;
  readonly y: NumberAttr;
  readonly width: NumberAttr;
  readonly height: NumberAttr;
  protected readonly xKeys = ['x'] as const;
  protected readonly yKeys = ['y'] as const;
  protected readonly dimensions = ['width', 'height'] as const;
  constructor(values: RectConfigValues = {}) {
    super(values);
    this.x = new NumberAttr('x', values.x ?? null);
    this.y = new NumberAttr('y', values.y ?? null);
    this.width = new NumberAttr('width', values.width ?? null);
    this.height = new NumberAttr('height', values.height ?? null);
  }

  geometryAttrs() {
    return [this.x, this.y, this.width, this.height];
  }
  protected recreate(geometry: Geometry, style: StyleConfig): RectConfig {
    return new RectConfig({
      x: geometry.x,
      y: geometry.y,
      width: geometry.width,
      height: geometry.height,
      ...style,
    });
  }
}
