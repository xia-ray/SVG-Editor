import { SvgShape } from './Shape/SvgShape.js';
import { ContainerShape } from './Shape/ContainerShape.js';
import { Group } from './Shape/Group.js';
import { TreeRenderer } from './TreeRenderer.js';
import { positiveNumber, validateId } from './validation.js';
import { XmlElement } from './XmlElement.js';
import type { DetachedSubtree } from '../Extension/ShapeProvider.js';
import type { ModelView, ShapeView } from '../Extension/ModelView.js';
import type { Placement } from './Placement.js';
import type { RemovedSubtree } from './RemovedSubtree.js';

interface Structure {
  shapes: Map<string, SvgShape>;
  children: Map<string | null, string[]>;
}
/** Ordered ID tree. Structural edits prepare the complete affected topology before commit. */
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
  container(id: string): ContainerShape {
    if (!this.has(id)) throw new Error(`no such container: ${id}`);
    const shape = this.find(id);
    if (!(shape instanceof ContainerShape)) throw new Error(`not a container: ${id}`);
    return shape;
  }
  children(parentId: string | null): readonly string[] {
    return parentId === null ? [...this.roots] : this.container(parentId).childIds;
  }
  assertNewId(id: string): void {
    validateId(id);
    if (this.has(id) || this.rootAttributes.id === id) throw new Error(`id already exists: ${id}`);
  }
  private structure(): Structure {
    return {
      shapes: new Map(this.shapes),
      children: new Map([
        [null, [...this.roots]],
        ...[...this.shapes.values()]
          .filter((shape) => shape.isContainer)
          .map((shape): [string, string[]] => [shape.id, [...shape.childIds]]),
      ]),
    };
  }
  /** All policy/plugin calls and XML-node lookup happen before the first live write. */
  private commitStructure(next: Structure): void {
    const visited = new Set<string>();
    const commits: (() => void)[] = [];
    const visit = (id: string, parent: string | null): void => {
      const shape = next.shapes.get(id);
      if (!shape) throw new Error(`no such shape: ${id}`);
      if (visited.has(id))
        throw new Error(`cannot group a container into its own descendant: ${id}`);
      visited.add(id);
      const ids = next.children.get(id) ?? [];
      if (shape instanceof ContainerShape) {
        const children = ids.map((child) => {
          const node = next.shapes.get(child);
          if (!node) throw new Error(`no such shape: ${child}`);
          return node;
        });
        shape.validateChildren(children);
        ids.forEach((child) => visit(child, id));
        commits.push(shape.prepareChildren(children, this));
      } else if (ids.length) throw new Error(`not a container: ${id}`);
      commits.push(shape.prepareParent(parent));
    };
    const roots = next.children.get(null)!;
    roots.forEach((id) => visit(id, null));
    if (visited.size !== next.shapes.size) throw new Error('invalid detached or cyclic structure');
    const elements = roots.map((id) => next.shapes.get(id)!.toSvgElement());
    const attrs = this.element.attributes();
    this.shapes = next.shapes;
    this.roots = roots;
    commits.forEach((commit) => commit());
    this.element.update(attrs, elements);
  }
  insert(
    shape: SvgShape,
    parentId: string | null = null,
    index = this.children(parentId).length,
  ): void {
    this.insertSubtree({ shape, children: [] }, parentId, index);
  }
  insertSubtree(
    tree: DetachedSubtree,
    parentId: string | null = null,
    index = this.children(parentId).length,
  ): void {
    const next = this.structure();
    const siblings = [...this.children(parentId)];
    if (!Number.isInteger(index) || index < 0 || index > siblings.length)
      throw new Error('invalid insertion index');
    const collect = (node: DetachedSubtree): void => {
      validateId(node.shape.id);
      if (next.shapes.has(node.shape.id) || this.rootAttributes.id === node.shape.id)
        throw new Error(`id already exists: ${node.shape.id}`);
      if (node.shape.parentId !== null || node.shape.childIds.length)
        throw new Error('subtree must be detached');
      next.shapes.set(node.shape.id, node.shape);
      next.children.set(
        node.shape.id,
        node.children.map((child) => child.shape.id),
      );
      node.children.forEach(collect);
    };
    collect(tree);
    siblings.splice(index, 0, tree.shape.id);
    next.children.set(parentId, siblings);
    this.commitStructure(next);
  }
  placement(id: string): Placement {
    const shape = this.find(id);
    return { id, parentId: shape.parentId, index: this.children(shape.parentId).indexOf(id) };
  }
  private isAncestor(ancestor: string, id: string): boolean {
    let parent = this.find(id).parentId;
    while (parent !== null) {
      if (parent === ancestor) return true;
      parent = this.find(parent).parentId;
    }
    return false;
  }
  reparent(id: string, parentId: string | null, index?: number): void {
    const shape = this.find(id);
    this.children(parentId);
    if (parentId !== null && (id === parentId || this.isAncestor(id, parentId)))
      throw new Error(`cannot move a container into its own descendant: ${id}`);
    const next = this.structure();
    next.children.set(
      shape.parentId,
      next.children.get(shape.parentId)!.filter((child) => child !== id),
    );
    const siblings = next.children.get(parentId)!;
    const target = index ?? siblings.length;
    if (!Number.isInteger(target) || target < 0 || target > siblings.length)
      throw new Error('invalid insertion index');
    siblings.splice(target, 0, id);
    this.commitStructure(next);
  }
  removeSubtree(id: string): RemovedSubtree {
    const placement = this.placement(id);
    const next = this.structure();
    const nodes: SvgShape[] = [];
    const collect = (id: string): void => {
      const shape = this.find(id);
      nodes.push(shape);
      shape.childIds.forEach(collect);
      next.shapes.delete(id);
      next.children.delete(id);
    };
    collect(id);
    next.children.set(
      placement.parentId,
      next.children.get(placement.parentId)!.filter((child) => child !== id),
    );
    this.commitStructure(next);
    return { placement, nodes };
  }
  deleteSubtree(id: string): void {
    this.removeSubtree(id);
  }
  restoreSubtree(removed: RemovedSubtree): void {
    const next = this.structure();
    for (const node of removed.nodes) {
      this.assertNewId(node.id);
      if (next.shapes.has(node.id)) throw new Error(`id already exists: ${node.id}`);
      next.shapes.set(node.id, node);
      if (node.isContainer) next.children.set(node.id, [...node.childIds]);
    }
    const siblings = next.children.get(removed.placement.parentId);
    if (!siblings) throw new Error(`no such container: ${removed.placement.parentId}`);
    if (removed.placement.index < 0 || removed.placement.index > siblings.length)
      throw new Error('invalid insertion index');
    siblings.splice(removed.placement.index, 0, removed.placement.id);
    this.commitStructure(next);
  }
  private place(next: Structure, placements: readonly Placement[]): void {
    const selected = new Set(placements.map((p) => p.id));
    for (const [parent, ids] of next.children)
      next.children.set(
        parent,
        ids.filter((id) => !selected.has(id)),
      );
    for (const p of [...placements].sort((a, b) => a.index - b.index)) {
      if (!next.shapes.has(p.id)) throw new Error(`no such shape: ${p.id}`);
      const siblings = next.children.get(p.parentId);
      if (!siblings) throw new Error(`no such container: ${p.parentId}`);
      siblings.splice(p.index, 0, p.id);
    }
  }
  restorePlacements(placements: readonly Placement[]): void {
    const next = this.structure();
    this.place(next, placements);
    this.commitStructure(next);
  }
  undoGroup(id: string, placements: readonly Placement[]): void {
    const group = this.container(id);
    group.validateDissolve();
    const next = this.structure();
    next.children.set(
      group.parentId,
      next.children.get(group.parentId)!.filter((child) => child !== id),
    );
    next.children.delete(id);
    next.shapes.delete(id);
    this.place(next, placements);
    this.commitStructure(next);
  }
  restoreGroup(group: ContainerShape, placement: Placement, children: readonly string[]): void {
    this.assertNewId(group.id);
    const next = this.structure();
    for (const id of children) this.find(id);
    for (const [parent, ids] of next.children)
      next.children.set(
        parent,
        ids.filter((id) => !children.includes(id)),
      );
    next.shapes.set(group.id, group);
    next.children.set(group.id, [...children]);
    const siblings = next.children.get(placement.parentId);
    if (!siblings) throw new Error(`no such container: ${placement.parentId}`);
    siblings.splice(placement.index, 0, group.id);
    this.commitStructure(next);
  }
  orderedIds(): string[] {
    const result: string[] = [];
    const visit = (id: string): void => {
      result.push(id);
      this.find(id).childIds.forEach(visit);
    };
    this.roots.forEach(visit);
    return result;
  }
  group(newId: string, ids: readonly string[]): void {
    this.assertNewId(newId);
    if (!ids.length) throw new Error('group requires at least one shape');
    if (new Set(ids).size !== ids.length) throw new Error('duplicate group member');
    const members = ids.map((id) => this.find(id));
    for (const a of ids)
      for (const b of ids)
        if (a !== b && this.isAncestor(a, b))
          throw new Error(`cannot group a container into its own descendant: ${a}`);
    const parent = members.every((shape) => shape.parentId === members[0]!.parentId)
      ? members[0]!.parentId
      : null;
    const selected = new Set(ids);
    const ordered = this.orderedIds().filter((id) => selected.has(id));
    const index = members.every((shape) => shape.parentId === parent)
      ? Math.min(...ids.map((id) => this.children(parent).indexOf(id)))
      : this.children(parent).length;
    const next = this.structure();
    for (const [container, children] of next.children)
      next.children.set(
        container,
        children.filter((id) => !selected.has(id)),
      );
    next.shapes.set(newId, new Group(newId));
    next.children.set(newId, ordered);
    next.children.get(parent)!.splice(index, 0, newId);
    this.commitStructure(next);
  }
  ungroup(id: string): void {
    const group = this.container(id);
    group.validateDissolve();
    const parent = group.parentId;
    if (parent === null) throw new Error(`cannot ungroup top-level container: ${id}`);
    const next = this.structure();
    const siblings = next.children.get(parent)!;
    siblings.splice(siblings.indexOf(id), 1, ...group.childIds);
    next.children.delete(id);
    next.shapes.delete(id);
    const clearDetachedGroup = group.prepareChildren([], this);
    this.commitStructure(next);
    // Detached group is retained by UngroupAction, with children saved separately.
    clearDetachedGroup();
  }
  reorder(id: string, front: boolean): void {
    const parent = this.find(id).parentId;
    const next = this.structure();
    const siblings = next.children.get(parent)!.filter((child) => child !== id);
    if (front) siblings.push(id);
    else siblings.unshift(id);
    next.children.set(parent, siblings);
    this.commitStructure(next);
  }
  importRootAttribute(name: string, value: string): void {
    this.rootAttributes[name] = value;
    this.syncXml();
  }
  resize(width: number, height: number): void {
    const w = positiveNumber(width, 'width'),
      h = positiveNumber(height, 'height');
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
    return new TreeRenderer().render(this, id);
  }
  /** Detached immutable snapshots are the only document access exposed to handlers. */
  view(): ModelView {
    const contents = new Map<string, string>();
    // Length-prefixed parts preserve exact content without repeatedly JSON-escaping
    // already encoded descendants (which grows exponentially with nesting depth).
    const fingerprint = (own: unknown, children: readonly string[]): string =>
      [JSON.stringify(own), ...children.map((id) => contents.get(id)!)]
        .map((part) => `${part.length}:${part}`)
        .join('');
    const nodes = this.orderedIds()
      .reverse()
      .map((id): ShapeView => {
        const shape = this.find(id);
        const content = fingerprint(
          {
            attrs: shape.attributes(),
            text: shape.toSvgElement().text(),
            kind: shape.kind,
          },
          shape.childIds,
        );
        contents.set(id, content);
        return Object.freeze({
          id,
          kind: shape.kind,
          tag: shape.tag,
          label: shape.label,
          parentId: shape.parentId,
          childIds: Object.freeze([...shape.childIds]),
          isContainer: shape.isContainer,
          attributes: Object.freeze(shape.attributes()),
          content,
        });
      });
    nodes.reverse();
    const byId = new Map(nodes.map((node) => [node.id, node]));
    return Object.freeze({
      width: this.width,
      height: this.height,
      rootIds: Object.freeze([...this.roots]),
      nodes: Object.freeze(nodes),
      content: fingerprint(this.element.attributes(), this.roots),
      find: (id: string): ShapeView => {
        const node = byId.get(id);
        if (!node) throw new Error(`no such shape: ${id}`);
        return node;
      },
    });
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
