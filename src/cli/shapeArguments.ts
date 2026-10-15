import { shapeDefinition } from '../Graph/ShapeFactory.js';
import { NumberAttr } from '../Graph/NumberAttr.js';
import { StringAttr } from '../Graph/StringAttr.js';
import type { ShapeAttr } from '../Graph/ShapeAttr.js';
import type { ShapeConfig } from '../Graph/ShapeConfig.js';
import { numberArgument } from './arguments.js';

/** CLI syntax stays strict even though internal configs support omitted fields. */
export function parseShapeConfig(type: string, params: readonly string[]): ShapeConfig {
  const definition = shapeDefinition(type);
  const config = definition.config;
  const geometry = config.geometryAttrs();
  const required = geometry.length + Number(config.text !== undefined);
  if (
    params.length < required ||
    params.length > required + Number(definition.optionalStyle !== null)
  )
    throw new Error(`invalid parameters for ${type}`);
  const attributes: ShapeAttr[] = geometry.map(
    (attr, index) => new NumberAttr(attr.name, numberArgument(params[index]!)),
  );
  if (config.text) attributes.push(new StringAttr('text', params[geometry.length]!));
  if (definition.optionalStyle && params[required] !== undefined)
    attributes.push(new StringAttr(definition.optionalStyle, params[required]!));
  return config.withAttributes(attributes);
}
/** Numeric values and allowed attribute names are resolved before constructing an action. */
export function parseShapeAttr(attribute: string, value: string): ShapeAttr {
  switch (attribute) {
    case 'x':
    case 'y':
    case 'width':
    case 'height':
    case 'cx':
    case 'cy':
    case 'r':
    case 'rx':
    case 'ry':
    case 'x1':
    case 'y1':
    case 'x2':
    case 'y2':
    case 'stroke-width':
      return new NumberAttr(attribute, numberArgument(value));
    case 'fill':
    case 'stroke':
    case 'text':
      return new StringAttr(attribute, value);
    default:
      throw new Error(`unknown attribute: ${attribute}`);
  }
}
