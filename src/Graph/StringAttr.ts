import { ShapeAttr } from './ShapeAttr.js';
/** An immutable fill, stroke or text attribute. */
export class StringAttr extends ShapeAttr {
  constructor(
    readonly name: 'fill' | 'stroke' | 'text',
    readonly value: string | null = null,
  ) {
    super();
    Object.freeze(this);
  }
}
