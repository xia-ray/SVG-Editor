import type { Placement } from './Placement.js';
import type { SvgShape } from './Shape/SvgShape.js';
export interface RemovedSubtree {
  readonly placement: Placement;
  readonly nodes: readonly SvgShape[];
}
