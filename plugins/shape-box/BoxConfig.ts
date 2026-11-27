import { ShapeConfig, NumberAttr, StringAttr } from '../../src/Extension/index.js';
import type { Geometry, StyleConfig } from '../../src/Extension/index.js';
export class BoxConfig extends ShapeConfig {
  readonly kind = 'box';
  protected readonly xKeys = ['x'] as const;
  protected readonly yKeys = ['y'] as const;
  protected readonly dimensions = ['width', 'height'] as const;
  private readonly values: Geometry;
  private readonly title: string;
  constructor(values: Geometry = {}, title = '', style: StyleConfig = {}) {
    super(style);
    this.values = { ...values };
    this.title = title;
  }
  geometryAttrs(): readonly NumberAttr[] {
    return (['x', 'y', 'width', 'height'] as const).map(
      (name) => new NumberAttr(name, this.values[name] ?? 0),
    );
  }
  override get text(): StringAttr {
    return new StringAttr('text', this.title);
  }
  protected recreate(geometry: Geometry, style: StyleConfig, text = ''): BoxConfig {
    return new BoxConfig(geometry, text, style);
  }
}
