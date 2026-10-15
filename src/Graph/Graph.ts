import { SvgShape } from './Shape/SvgShape.js';
import { Group } from './Shape/Group.js';
import { positiveNumber, validateId } from './validation.js';
import { XmlElement } from './XmlElement.js';
import type { Placement } from './Placement.js';
import type { RemovedSubtree } from './RemovedSubtree.js';
/** Owns the canvas and ordered ID tree; all structural edits maintain lookup and parent invariants. */
export class Graph {
  private readonly element = new XmlElement('svg', {});
  private shapes = new Map<string, SvgShape>();
  private rootAttributes: Record<string, string> = {};
  private roots: string[] = [];
  private canvasWidth: number;
  private canvasHeight: number;
  constructor(width = 800, height = 600) {
    this.canvasWidth = positiveNumber(width, 'width');
    this.canvasHeight = positiveNumber(height, 'height');
    this.syncXml();
  }
  get width(): number {
    return this.canvasWidth;
  }
  get height(): number {
    return this.canvasHeight;
  }
  get size(): number {
    return this.shapes.size;
  }
  has(id: string): boolean {
    return this.shapes.has(id);
  }
  find(id: string): SvgShape {
    const shape = this.shapes.get(id);
    if (!shape) throw new Error(`no such shape: ${id}`);
    return shape;
  }
  container(id: string): Group {
    if (!this.has(id)) throw new Error(`no such container: ${id}`);
    const shape = this.find(id);
    if (!(shape instanceof Group)) throw new Error(`not a container: ${id}`);
    return shape;
  }
  children(parentId: string | null): readonly string[] {
    return parentId === null ? [...this.roots] : this.container(parentId).childIds;
  }
  private replaceChildren(parentId: string | null, ids: readonly string[]): void {
    if (parentId === null) {
      this.roots = [...ids];
      this.syncXml();
    } else this.container(parentId).replaceChildren(ids);
  }
  assertNewId(id: string): void {
    validateId(id);
    if (this.has(id) || this.rootAttributes.id === id) throw new Error(`id already exists: ${id}`);
  }
  /** Attach a new shape only after ID, parent and insertion-index validation. */
  insert(
    shape: SvgShape,
    parentId: string | null = null,
    index = this.children(parentId).length,
  ): void {
    this.assertNewId(shape.id);
    const siblings = [...this.children(parentId)];
    if (shape.childIds.length) throw new Error('insert requires a detached empty container');
    if (!Number.isInteger(index) || index < 0 || index > siblings.length)
      throw new Error('invalid insertion index');
    this.shapes.set(shape.id, shape);
    shape.attachTo(parentId);
    if (shape instanceof Group) shape.bind(this);
    siblings.splice(index, 0, shape.id);
    this.replaceChildren(parentId, siblings);
  }
  private detach(id: string): void {
    const shape = this.find(id);
    this.replaceChildren(
      shape.parentId,
      this.children(shape.parentId).filter((child) => child !== id),
    );
  }
  private isAncestor(ancestor: string, id: string): boolean {
    let parent = this.find(id).parentId;
    while (parent !== null) {
      if (parent === ancestor) return true;
      parent = this.find(parent).parentId;
    }
    return false;
  }
  placement(id: string): Placement {
    const shape = this.find(id);
    return { id, parentId: shape.parentId, index: this.children(shape.parentId).indexOf(id) };
  }
  /** Validate the destination and reject cycles before detaching the old edge. */
  reparent(id: string, parentId: string | null, index?: number): void {
    const shape = this.find(id);
    this.children(parentId);
    if (parentId !== null && (id === parentId || this.isAncestor(id, parentId)))
      throw new Error(`cannot move a container into its own descendant: ${id}`);
    const siblings = this.children(parentId).filter((child) => child !== id);
    const target = index ?? siblings.length;
    if (!Number.isInteger(target) || target < 0 || target > siblings.length)
      throw new Error('invalid insertion index');
    this.detach(id);
    shape.attachTo(parentId);
    siblings.splice(target, 0, id);
    this.replaceChildren(parentId, siblings);
  }
  /** Detach actual subtree objects and retain their original root placement for undo. */
  removeSubtree(id: string): RemovedSubtree {
    const placement = this.placement(id);
    const nodes: SvgShape[] = [];
    const collect = (node: SvgShape): void => {
      nodes.push(node);
      node.childIds.forEach((child) => collect(this.find(child)));
    };
    collect(this.find(id));
    this.detach(id);
    nodes.forEach((node) => this.shapes.delete(node.id));
    return { placement, nodes };
  }
  deleteSubtree(id: string): void {
    this.removeSubtree(id);
  }
  /** Restore objects removed by a prior edit; do not recreate or clone shapes. */
  restoreSubtree(removed: RemovedSubtree): void {
    const { placement, nodes } = removed;
    const siblings = [...this.children(placement.parentId)];
    nodes.forEach((node) => this.assertNewId(node.id));
    for (const node of nodes) this.shapes.set(node.id, node);
    for (const node of nodes) {
      if (node instanceof Group) node.bind(this);
    }
    siblings.splice(placement.index, 0, placement.id);
    this.replaceChildren(placement.parentId, siblings);
  }
  /** Restore original sibling indices after a multi-parent grouping operation. */
  restorePlacements(placements: readonly Placement[]): void {
    // Remove all affected siblings first so original indices remain meaningful.
    placements.forEach((p) => this.detach(p.id));
    for (const p of [...placements].sort((a, b) => a.index - b.index)) {
      const siblings = [...this.children(p.parentId)];
      siblings.splice(p.index, 0, p.id);
      this.find(p.id).attachTo(p.parentId);
      this.replaceChildren(p.parentId, siblings);
    }
  }
  orderedIds(): string[] {
    const result: string[] = [];
    const visit = (id: string): void => {
      result.push(id);
      for (const child of this.find(id).childIds) visit(child);
    };
    this.roots.forEach(visit);
    return result;
  }
  /** Preserve document traversal order and reject ancestor/descendant selections. */
  group(newId: string, ids: readonly string[]): void {
    this.assertNewId(newId);
    if (!ids.length) throw new Error('group requires at least one shape');
    if (new Set(ids).size !== ids.length) throw new Error('duplicate group member');
    const members = ids.map((id) => this.find(id));
    for (const a of ids)
      for (const b of ids)
        if (a !== b && this.isAncestor(a, b))
          throw new Error(`cannot group a container into its own descendant: ${a}`);
    const parentId = members.every((shape) => shape.parentId === members[0]!.parentId)
      ? members[0]!.parentId
      : null;
    const selected = new Set(ids);
    const ordered = this.orderedIds().filter((id) => selected.has(id));
    const siblings = this.children(parentId);
    const index = members.every((shape) => shape.parentId === parentId)
      ? Math.min(...ids.map((id) => siblings.indexOf(id)))
      : siblings.length;
    this.insert(new Group(newId), parentId, index);
    for (const id of ordered) this.reparent(id, newId);
  }
  /** Promote children into the original slot; root-level groups cannot be dissolved. */
  ungroup(id: string): void {
    const group = this.container(id);
    const parentId = group.parentId;
    if (parentId === null) throw new Error(`cannot ungroup top-level container: ${id}`);
    const siblings = [...this.children(parentId)];
    siblings.splice(siblings.indexOf(id), 1, ...group.childIds);
    for (const child of group.childIds) this.find(child).attachTo(parentId);
    this.replaceChildren(parentId, siblings);
    this.shapes.delete(id);
    group.replaceChildren([]);
  }
  reorder(id: string, front: boolean): void {
    const shape = this.find(id);
    this.detach(id);
    const siblings = [...this.children(shape.parentId)];
    if (front) siblings.push(id);
    else siblings.unshift(id);
    this.replaceChildren(shape.parentId, siblings);
  }
  importRootAttribute(name: string, value: string): void {
    this.rootAttributes[name] = value;
    this.syncXml();
  }
  /** Validate both dimensions before changing canvas state. */
  resize(width: number, height: number): void {
    const w = positiveNumber(width, 'width');
    const h = positiveNumber(height, 'height');
    this.canvasWidth = w;
    this.canvasHeight = h;
    delete this.rootAttributes.viewBox;
    this.syncXml();
  }
  toSvgElement(): XmlElement {
    return this.element;
  }
  private syncXml(): void {
    this.element.update(
      {
        xmlns: 'http://www.w3.org/2000/svg',
        width: String(this.width),
        height: String(this.height),
        viewBox: `0 0 ${this.width} ${this.height}`,
        ...this.rootAttributes,
      },
      this.roots.map((id) => this.find(id).toSvgElement()),
    );
  }
  tree(id?: string): string {
    const rows: { label: string; summary: string }[] = [];
    const visit = (nodeId: string, prefix: string, connector: string): void => {
      const shape = this.find(nodeId);
      rows.push({ label: prefix + connector + shape.label, summary: shape.summary() });
      const childPrefix =
        prefix + (connector ? (connector === '\u2514\u2500\u2500 ' ? '    ' : '\u2502   ') : '');
      shape.childIds.forEach((child, index, children) =>
        visit(
          child,
          childPrefix,
          index === children.length - 1 ? '\u2514\u2500\u2500 ' : '\u251c\u2500\u2500 ',
        ),
      );
    };
    if (id !== undefined) visit(id, '', '');
    else {
      rows.push({ label: `svg (${this.width}x${this.height})`, summary: '' });
      this.roots.forEach((root, index) =>
        visit(
          root,
          '',
          index === this.roots.length - 1 ? '\u2514\u2500\u2500 ' : '\u251c\u2500\u2500 ',
        ),
      );
    }
    const column =
      Math.max(0, ...rows.filter((row) => row.summary).map((row) => row.label.length)) + 2;
    return rows
      .map((row) => (row.summary ? row.label.padEnd(column) + row.summary : row.label))
      .join('\n');
  }
  show(id: string): string {
    const shape = this.find(id);
    const header = `${shape.label}  parent=${shape.parentId === null ? 'svg' : this.find(shape.parentId).label}`;
    const details = shape.details();
    return details
      ? header +
          '\n' +
          details
            .split('\n')
            .map((line) => '  ' + line)
            .join('\n')
      : header;
  }
}
