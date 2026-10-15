import { SvgShape } from './SvgShape.js';
export class Line extends SvgShape {
  constructor(id: string, geometry: Record<string, number>) { super(id, 'line', geometry, ["x1", "x2"], ["y1", "y2"], []); }
}
