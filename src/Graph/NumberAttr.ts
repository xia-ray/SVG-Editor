import { ShapeAttr } from './ShapeAttr.js';
import type { GeometryAttribute } from './ShapeAttr.js';
/** An immutable numeric geometry or stroke-width attribute. */
export class NumberAttr extends ShapeAttr {
  constructor(
    readonly name: GeometryAttribute | 'stroke-width',
    readonly value: number | null = null,
  ) {
    super();
    Object.freeze(this);
  }
}
