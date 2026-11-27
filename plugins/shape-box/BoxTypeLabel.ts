import type { TreeDecorator, TreeRow } from '../../src/Extension/index.js';
export class BoxTypeLabel implements TreeDecorator {
  readonly name = 'box-type-label';
  suffix(row: TreeRow): string {
    return row.shape?.kind === 'box' ? '(box)' : '';
  }
}
