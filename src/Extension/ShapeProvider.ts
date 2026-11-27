import type { ShapeConfig } from '../Graph/ShapeConfig.js';
import type { SvgShape } from '../Graph/Shape/SvgShape.js';
import type { XmlElement } from '../Graph/XmlElement.js';

export interface DetachedSubtree {
  readonly shape: SvgShape;
  readonly children: readonly DetachedSubtree[];
}
export interface ShapeCreation {
  create(id: string, config: ShapeConfig): DetachedSubtree;
}
/** Construction and read-back belong to providers, not name branches in the model. */
export interface ShapeProvider {
  readonly name: string;
  readonly syntax: string;
  /** Explicit opt-in to data-kind recognition; ordinary SVG providers leave this absent. */
  readonly marker?: string;
  parse(params: readonly string[]): ShapeConfig;
  create(id: string, config: ShapeConfig, context: ShapeCreation): DetachedSubtree;
  read(element: XmlElement): SvgShape;
}
