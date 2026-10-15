import { NumberAttr } from './NumberAttr.js';
import { StringAttr } from './StringAttr.js';
import { Rect } from './Shape/Rect.js';
import { RectConfig } from './RectConfig.js';
import { Circle } from './Shape/Circle.js';
import { CircleConfig } from './CircleConfig.js';
import { Ellipse } from './Shape/Ellipse.js';
import { EllipseConfig } from './EllipseConfig.js';
import { Line } from './Shape/Line.js';
import { LineConfig } from './LineConfig.js';
import { Text } from './Shape/Text.js';
import { TextConfig } from './TextConfig.js';
import { Group } from './Shape/Group.js';
import { GroupConfig } from './GroupConfig.js';
import type { ShapeConfig } from './ShapeConfig.js';
import type { SvgShape } from './Shape/SvgShape.js';
import type { XmlElement } from './XmlElement.js';
import { parseNumber } from './validation.js';

/** Shared shape schema. External syntaxes decode values before constructing actions/shapes. */
interface ShapeDefinition {
  readonly config: ShapeConfig;
  readonly optionalStyle: 'fill' | 'stroke' | null;
}
// The single shape-name mapping; a future provider registry can replace this table.
const definitions: ReadonlyMap<string, ShapeDefinition> = new Map([
  ['rect', { config: new RectConfig(), optionalStyle: 'fill' }],
  ['circle', { config: new CircleConfig(), optionalStyle: 'fill' }],
  ['ellipse', { config: new EllipseConfig(), optionalStyle: 'fill' }],
  ['line', { config: new LineConfig(), optionalStyle: 'stroke' }],
  ['text', { config: new TextConfig(), optionalStyle: null }],
  ['g', { config: new GroupConfig(), optionalStyle: null }],
]);
export function shapeDefinition(type: string): ShapeDefinition {
  const definition = definitions.get(type);
  if (!definition) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
  return definition;
}

/** Construct from typed inputs; no CLI tokens enter the model or action layer. */
export function createShape(id: string, config: ShapeConfig): SvgShape {
  if (config instanceof RectConfig) return new Rect(id, config);
  if (config instanceof CircleConfig) return new Circle(id, config);
  if (config instanceof EllipseConfig) return new Ellipse(id, config);
  if (config instanceof LineConfig) return new Line(id, config);
  if (config instanceof TextConfig) return new Text(id, config);
  if (config instanceof GroupConfig) return new Group(id, config);
  throw new Error('unsupported shape config');
}
/** XML is an external string boundary; parse it once into the same typed configs. */
export function shapeFromSvgElement(element: XmlElement): SvgShape {
  const attrs = element.attributes();
  const template = shapeDefinition(element.name).config;
  const attributes = template
    .geometryAttrs()
    .map((attr) => new NumberAttr(attr.name, parseNumber(attrs[attr.name] ?? '0', attr.name)));
  const config = template.withAttributes([
    ...attributes,
    new StringAttr('fill', attrs.fill ?? null),
    new StringAttr('stroke', attrs.stroke ?? null),
    new NumberAttr(
      'stroke-width',
      attrs['stroke-width'] === undefined
        ? null
        : parseNumber(attrs['stroke-width'], 'stroke-width'),
    ),
    ...(template.text ? [new StringAttr('text', element.text())] : []),
  ]);
  const shape = createShape(attrs.id!, config);
  for (const [name, value] of Object.entries(attrs))
    if (
      !['id', 'fill', 'stroke', 'stroke-width'].includes(name) &&
      !config.geometryAttrs().some((attr) => attr.name === name)
    )
      shape.importAttribute(name, value);
  return shape;
}
