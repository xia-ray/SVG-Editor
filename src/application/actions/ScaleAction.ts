import { GeometryAction } from './GeometryAction.js';
import type { SvgShape } from '../../domain/SvgShape.js';
export class ScaleAction extends GeometryAction {
  constructor(id: string, private readonly factor: number) { super(id); }
  protected apply(shape: SvgShape): void { shape.scale(this.factor); }
  protected summary(shape: SvgShape): string { return `${shape.label} scaled by ${this.factor}`; }
}
