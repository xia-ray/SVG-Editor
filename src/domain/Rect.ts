import { SvgShape } from './SvgShape.js';
export class Rect extends SvgShape {
  constructor(id: string, geometry: Record<string, number>) { super(id, 'rect', geometry, ["x"], ["y"], ["width", "height"]); }
}
