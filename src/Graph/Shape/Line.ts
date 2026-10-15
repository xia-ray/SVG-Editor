import { SvgShape } from './SvgShape.js';
import { LineConfig } from '../LineConfig.js';
export class Line extends SvgShape {
  constructor(id: string, config: LineConfig) {
    super(id, config);
  }
  protected override geometrySummary(): string {
    const { x1, y1, x2, y2 } = this.geometryValues();
    return `(${x1},${y1}) -> (${x2},${y2})`;
  }
}
