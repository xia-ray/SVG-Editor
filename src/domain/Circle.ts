import { SvgShape } from './SvgShape.js';
export class Circle extends SvgShape {
  constructor(id: string, geometry: Record<string, number>) { super(id, 'circle', geometry, ["cx"], ["cy"], ["r"]); }
}
