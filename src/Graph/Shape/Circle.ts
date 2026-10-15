import { SvgShape } from './SvgShape.js';
import { CircleConfig } from '../CircleConfig.js';
export class Circle extends SvgShape {
  constructor(id: string, config: CircleConfig) {
    super(id, config);
  }
}
