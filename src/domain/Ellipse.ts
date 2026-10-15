import { SvgShape } from './SvgShape.js';
export class Ellipse extends SvgShape {
  constructor(id: string, geometry: Record<string, number>) { super(id, 'ellipse', geometry, ["cx"], ["cy"], ["rx", "ry"]); }
}
