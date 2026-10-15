import { SvgShape } from './SvgShape.js';
import { TextConfig } from '../TextConfig.js';
export class Text extends SvgShape {
  constructor(id: string, config: TextConfig) {
    super(id, config);
  }
  protected override geometrySummary(): string {
    const { x, y } = this.geometryValues();
    return `(${x},${y}) ${JSON.stringify(this.getAttribute('text'))}`;
  }
}
