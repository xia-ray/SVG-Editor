import { SvgShape } from './SvgShape.js';
import { EllipseConfig } from '../EllipseConfig.js';
export class Ellipse extends SvgShape {
  constructor(id: string, config: EllipseConfig) {
    super(id, config);
  }
}
