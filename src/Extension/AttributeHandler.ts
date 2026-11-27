import type { ShapeAttr } from '../Graph/ShapeAttr.js';
import type { ModelView, ShapeView } from './ModelView.js';

/** Proposals only: handlers never receive live Graph/Session access. */
export interface ChangeBuilder {
  set(id: string, attributes: readonly ShapeAttr[]): void;
}
export interface AttributeHandler {
  readonly name: string;
  handles(target: ShapeView, attribute: string): boolean;
  prepare(
    target: ShapeView,
    attribute: string,
    value: string,
    document: ModelView,
    changes: ChangeBuilder,
  ): void;
}
