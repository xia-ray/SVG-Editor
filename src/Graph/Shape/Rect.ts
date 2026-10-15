import { SvgShape } from './SvgShape.js';
import { RectConfig } from '../RectConfig.js';
export class Rect extends SvgShape {
  constructor(id: string, config: RectConfig) {
    super(id, config);
  }
  protected override geometrySummary(): string {
    const { x, y, width, height } = this.geometryValues();
    return `x=${x} y=${y} w=${width} h=${height}`;
  }
}
