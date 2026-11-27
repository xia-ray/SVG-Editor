import type { TreeDecorator, TreeRow, DocumentEvent } from '../../src/Extension/index.js';
/** Saved-content comparison, with ancestor propagation through subtree fingerprints. */
export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';
  private baseline = new Map<string, string>();
  private root = '';
  update(event: DocumentEvent): void {
    if (event.type === 'opened' || event.type === 'saved') {
      this.baseline = new Map(event.document.nodes.map((node) => [node.id, node.content]));
      this.root = event.document.content;
    }
  }
  suffix(row: TreeRow): string {
    return (
      row.shape
        ? this.baseline.get(row.shape.id) !== row.shape.content
        : this.root !== row.document.content
    )
      ? '*'
      : '';
  }
}
