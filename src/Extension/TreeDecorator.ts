import type { ModelView, ShapeView } from './ModelView.js';
export interface TreeRow {
  readonly shape: ShapeView | null;
  readonly document: ModelView;
}
export interface TreeDecorator {
  readonly name: string;
  suffix(row: TreeRow): string;
}
