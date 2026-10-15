import { NumberAttr } from './NumberAttr.js';
import { StringAttr } from './StringAttr.js';
import { ShapeConfig } from './ShapeConfig.js';
import type { Geometry, StyleConfig } from './ShapeConfig.js';
export interface TextConfigValues extends StyleConfig {
  readonly x?: number | null;
  readonly y?: number | null;
  readonly text?: string | null;
}
export class TextConfig extends ShapeConfig {
  readonly kind = 'text';
  readonly x: NumberAttr;
  readonly y: NumberAttr;
  private readonly content: StringAttr;
  protected readonly xKeys = ['x'] as const;
  protected readonly yKeys = ['y'] as const;
  protected readonly dimensions = [] as const;
  constructor(values: TextConfigValues = {}) {
    super(values);
    this.x = new NumberAttr('x', values.x ?? null);
    this.y = new NumberAttr('y', values.y ?? null);
    this.content = new StringAttr('text', values.text ?? null);
  }
  override get text(): StringAttr {
    return this.content;
  }
  geometryAttrs() {
    return [this.x, this.y];
  }
  protected recreate(geometry: Geometry, style: StyleConfig, text?: string): TextConfig {
    return new TextConfig({ x: geometry.x, y: geometry.y, ...style, text });
  }
}
