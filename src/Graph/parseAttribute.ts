import { NumberAttr } from './NumberAttr.js';
import { StringAttr } from './StringAttr.js';
import type { ShapeAttr } from './ShapeAttr.js';
function parseAttributeNumber(value: string): number {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value)))
    throw new Error(`invalid number: ${value}`);
  return Number(value);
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
      return new NumberAttr(attribute, parseAttributeNumber(value));
    case 'fill':
    case 'stroke':
    case 'text':
      return new StringAttr(attribute, value);
    default:
      throw new Error(`unknown attribute: ${attribute}`);
  }
}
