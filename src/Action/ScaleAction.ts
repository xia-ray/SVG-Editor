import { GeometryAction } from './GeometryAction.js';
import type { SvgShape } from '../Graph/Shape/SvgShape.js';
/** Scale all geometric coordinates and dimensions by a positive factor. */
export class ScaleAction extends GeometryAction {
  constructor(
    id: string,
    private readonly factor: number,
  ) {
    super(id);
  }
  protected validate(shape: SvgShape): void {
    shape.validateScale(this.factor);
  }
  protected prepare(shape: SvgShape): () => void {
    return shape.prepareScale(this.factor);
  }
  protected summary(shape: SvgShape): string {
    return `${shape.label} scaled by ${this.factor}`;
  }
}
