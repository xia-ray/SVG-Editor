import { parseNumber, positiveNumber } from './validation.js';
import { NumberAttr } from './NumberAttr.js';
import { StringAttr } from './StringAttr.js';
import type { ShapeAttr, GeometryAttribute } from './ShapeAttr.js';

export type Geometry = Partial<Record<GeometryAttribute, number>>;
export interface StyleConfig {
  readonly fill?: string | null;
  readonly stroke?: string | null;
  readonly strokeWidth?: number | null;
}
/** Nullable attribute values mean unspecified input; stored geometry is resolved before use. */
export abstract class ShapeConfig {
  abstract readonly kind: 'rect' | 'circle' | 'ellipse' | 'line' | 'text' | 'g';
  readonly fill: StringAttr;
  readonly stroke: StringAttr;
  readonly strokeWidth: NumberAttr;
  protected constructor(style: StyleConfig = {}) {
    this.fill = new StringAttr('fill', style.fill ?? null);
    this.stroke = new StringAttr('stroke', style.stroke ?? null);
    this.strokeWidth = new NumberAttr('stroke-width', style.strokeWidth ?? null);
  }
  abstract geometryAttrs(): readonly NumberAttr[];
  protected abstract recreate(geometry: Geometry, style: StyleConfig, text?: string): ShapeConfig;
  protected abstract readonly xKeys: readonly GeometryAttribute[];
  protected abstract readonly yKeys: readonly GeometryAttribute[];
  protected abstract readonly dimensions: readonly GeometryAttribute[];
  get text(): StringAttr | undefined {
    return undefined;
  }
  attributes(): readonly ShapeAttr[] {
    return [
      ...this.geometryAttrs(),
      this.fill,
      this.stroke,
      this.strokeWidth,
      ...(this.text ? [this.text] : []),
    ];
  }
  geometryValues(): Geometry {
    return Object.fromEntries(this.geometryAttrs().map((attr) => [attr.name, attr.value ?? 0]));
  }
  private styles(): StyleConfig {
    return {
      fill: this.fill.value,
      stroke: this.stroke.value,
      strokeWidth: this.strokeWidth.value,
    };
  }
  resolved(): ShapeConfig {
    const geometry = this.geometryValues();
    for (const [key, value] of Object.entries(geometry)) parseNumber(value, key);
    for (const key of this.dimensions)
      if (geometry[key]! < 0) throw new Error(`${key} must be non-negative`);
    if (this.strokeWidth.value !== null && parseNumber(this.strokeWidth.value, 'stroke-width') < 0)
      throw new Error('stroke-width must be non-negative');
    return this.recreate(geometry, this.styles(), this.text?.value ?? '');
  }
  withGeometry(geometry: Geometry): ShapeConfig {
    const current = this.geometryValues();
    for (const key of Object.keys(geometry))
      if (!Object.hasOwn(current, key)) throw new Error(`unknown attribute: ${key}`);
    return this.recreate(
      { ...current, ...geometry },
      this.styles(),
      this.text?.value ?? '',
    ).resolved();
  }
  moved(dx: number, dy: number): ShapeConfig {
    parseNumber(dx);
    parseNumber(dy);
    const values = this.geometryValues();
    for (const key of this.xKeys) values[key] = values[key]! + dx;
    for (const key of this.yKeys) values[key] = values[key]! + dy;
    return this.withGeometry(values);
  }
  scaled(factor: number): ShapeConfig {
    positiveNumber(factor, 'scale factor');
    return this.withGeometry(
      Object.fromEntries(
        Object.entries(this.geometryValues()).map(([key, value]) => [key, value * factor]),
      ),
    );
  }
  /** Resolve all supplied attributes before committing. Null means skip, except explicit undo restoration. */
  withAttributes(attributes: readonly ShapeAttr[], restore = false): ShapeConfig {
    const geometry = this.geometryValues();
    let { fill, stroke, strokeWidth } = this.styles();
    let text = this.text?.value ?? '';
    for (const attr of attributes) {
      const current = this.attributes().find((candidate) => candidate.name === attr.name);
      if (!current) throw new Error(`unknown attribute: ${attr.name}`);
      if (
        current instanceof NumberAttr !== attr instanceof NumberAttr ||
        current instanceof StringAttr !== attr instanceof StringAttr
      )
        throw new Error(`invalid attribute type: ${attr.name}`);
      if (attr.value === null && !restore) continue;
      if (attr instanceof NumberAttr) {
        if (attr.name === 'stroke-width') strokeWidth = attr.value;
        else {
          if (attr.value === null) throw new Error(`cannot remove geometry: ${attr.name}`);
          geometry[attr.name] = attr.value;
        }
      } else if (attr instanceof StringAttr) {
        if (attr.name === 'fill') fill = attr.value;
        else if (attr.name === 'stroke') stroke = attr.value;
        else {
          if (attr.value === null) throw new Error('cannot remove text');
          text = attr.value;
        }
      }
    }
    return this.recreate(geometry, { fill, stroke, strokeWidth }, text).resolved();
  }
  previous(attributes: readonly ShapeAttr[]): readonly ShapeAttr[] {
    const names = new Set(
      attributes.filter((attr) => attr.value !== null).map((attr) => attr.name),
    );
    return this.attributes().filter((attr) => names.has(attr.name));
  }
}
