import type { NumberAttr } from './NumberAttr.js';
import { ShapeConfig } from './ShapeConfig.js';
import type { Geometry, StyleConfig } from './ShapeConfig.js';
export interface GroupConfigValues extends StyleConfig {}
export class GroupConfig extends ShapeConfig {
  readonly kind = 'g';

  protected readonly xKeys = [] as const;
  protected readonly yKeys = [] as const;
  protected readonly dimensions = [] as const;
  constructor(values: GroupConfigValues = {}) {
    super(values);
  }

  geometryAttrs(): readonly NumberAttr[] {
    return [];
  }
  protected recreate(geometry: Geometry, style: StyleConfig): GroupConfig {
    return new GroupConfig({ ...style });
  }
}
