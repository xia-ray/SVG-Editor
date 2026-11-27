import type { ShapeProvider, DetachedSubtree } from '../Extension/ShapeProvider.js';
import type { ShapeConfig } from './ShapeConfig.js';
import type { SvgShape } from './Shape/SvgShape.js';
import type { XmlElement } from './XmlElement.js';
import { NumberAttr } from './NumberAttr.js';
import { StringAttr } from './StringAttr.js';
import { parseNumber } from './validation.js';

/** Shared typed schema adapter for built-in primitives. */
export class BuiltinShapeProvider implements ShapeProvider {
  readonly name: string;
  constructor(
    private readonly template: ShapeConfig,
    readonly syntax: string,
    private readonly optionalStyle: 'fill' | 'stroke' | null,
    private readonly construct: (id: string, config: ShapeConfig) => SvgShape,
  ) {
    this.name = template.kind;
  }
  parse(params: readonly string[]): ShapeConfig {
    const geometry = this.template.geometryAttrs();
    const required = geometry.length + Number(this.template.text !== undefined);
    if (params.length < required || params.length > required + Number(this.optionalStyle !== null))
      throw new Error(`invalid parameters for ${this.name}`);
    const attrs = geometry.map((attr, i) => {
      const value = params[i]!;
      if (
        !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
        !Number.isFinite(Number(value))
      )
        throw new Error(`invalid number: ${value}`);
      return new NumberAttr(attr.name, Number(value));
    });
    return this.template.withAttributes([
      ...attrs,
      ...(this.template.text ? [new StringAttr('text', params[geometry.length]!)] : []),
      ...(this.optionalStyle && params[required] !== undefined
        ? [new StringAttr(this.optionalStyle, params[required]!)]
        : []),
    ]);
  }
  create(id: string, config: ShapeConfig): DetachedSubtree {
    return { shape: this.construct(id, config), children: [] };
  }
  read(element: XmlElement): SvgShape {
    const attrs = element.attributes();
    const config = this.template.withAttributes([
      ...this.template
        .geometryAttrs()
        .map((attr) => new NumberAttr(attr.name, parseNumber(attrs[attr.name] ?? '0', attr.name))),
      new StringAttr('fill', attrs.fill ?? null),
      new StringAttr('stroke', attrs.stroke ?? null),
      new NumberAttr(
        'stroke-width',
        attrs['stroke-width'] === undefined
          ? null
          : parseNumber(attrs['stroke-width'], 'stroke-width'),
      ),
      ...(this.template.text ? [new StringAttr('text', element.text())] : []),
    ]);
    const shape = this.construct(attrs.id!, config);
    for (const [name, value] of Object.entries(attrs))
      if (
        !['id', 'fill', 'stroke', 'stroke-width'].includes(name) &&
        !config.geometryAttrs().some((attr) => attr.name === name)
      )
        shape.importAttribute(name, value);
    return shape;
  }
}
