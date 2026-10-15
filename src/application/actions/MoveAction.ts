import { GeometryAction } from './GeometryAction.js';
import type { SvgShape } from '../../domain/SvgShape.js';
export class MoveAction extends GeometryAction {
  constructor(id: string, private readonly dx: number, private readonly dy: number) { super(id); }
  protected apply(shape: SvgShape): void { shape.move(this.dx, this.dy); }
  protected summary(shape: SvgShape): string { return `${shape.label} moved by (${this.dx},${this.dy})`; }
}
