import type { Graph } from './Graph.js';
import type { TreeDecorator } from '../Extension/TreeDecorator.js';
/** Keep baseline columns independent of optional suffix widths. */
export class TreeRenderer {
  constructor(private readonly decorators: readonly TreeDecorator[] = []) {}
  render(graph: Graph, id?: string): string {
    const rows: { id: string | null; label: string; summary: string }[] = [];
    const visit = (nodeId: string, prefix: string, connector: string): void => {
      const shape = graph.find(nodeId);
      rows.push({
        id: nodeId,
        label: prefix + connector + shape.treeLabel,
        summary: shape.summary(),
      });
      const childPrefix = prefix + (connector ? (connector === '└── ' ? '    ' : '│   ') : '');
      shape.childIds.forEach((child, index, children) =>
        visit(child, childPrefix, index === children.length - 1 ? '└── ' : '├── '),
      );
    };
    if (id !== undefined) visit(id, '', '');
    else {
      rows.push({ id: null, label: `svg (${graph.width}x${graph.height})`, summary: '' });
      graph
        .children(null)
        .forEach((root, index, roots) =>
          visit(root, '', index === roots.length - 1 ? '└── ' : '├── '),
        );
    }
    const column =
      Math.max(0, ...rows.filter((row) => row.summary).map((row) => row.label.length)) + 2;
    const document = this.decorators.length ? graph.view() : undefined;
    return rows
      .map((row) => {
        const base = row.summary ? row.label.padEnd(column) + row.summary : row.label;
        const suffixes = this.decorators
          .map((decorator) => {
            const suffix = decorator.suffix(
              Object.freeze({
                shape: row.id === null ? null : document!.find(row.id),
                document: document!,
              }),
            );
            if (typeof suffix !== 'string' || /[\r\n]/.test(suffix))
              throw new Error(`invalid tree decoration: ${decorator.name}`);
            return suffix;
          })
          .filter(Boolean);
        return suffixes.length ? `${base} ${suffixes.join(' ')}` : base;
      })
      .join('\n');
  }
}
