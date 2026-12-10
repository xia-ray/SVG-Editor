import { Group } from "./Group";
import { Shape } from "./Shape";
import { SvgValue } from "./SvgValue";

interface Location {
  shape: Shape;
  parent: Group;
  ancestors: readonly Group[];
}

export class Drawing {
  private canvasWidth = 800;
  private canvasHeight = 600;
  private readonly canvas = new Group("(canvas)");
  private readonly svgAttributes = new Map<string, string>();

  constructor(width = 800, height = 600) { this.resize(width, height); }

  get width(): number { return this.canvasWidth; }
  get height(): number { return this.canvasHeight; }
  get size(): string { return this.width + "x" + this.height; }
  get root(): Group { return this.canvas; }
  get attributes(): ReadonlyMap<string, string> { return this.svgAttributes; }

  resize(width: number, height: number): void {
    SvgValue.positive(width, "canvas width must be positive");
    SvgValue.positive(height, "canvas height must be positive");
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.svgAttributes.set("viewBox", "0 0 " + width + " " + height);
  }

  importAttribute(key: string, value: string): void { this.svgAttributes.set(key, value); }

  clone(): Drawing {
    const copy = new Drawing(this.width, this.height);
    for (const [key, value] of this.attributes) copy.importAttribute(key, value);
    for (const child of this.canvas.children) copy.canvas.insert(child.clone());
    return copy;
  }

  private *locations(parent = this.canvas, ancestors: readonly Group[] = [parent]): Generator<Location> {
    for (const shape of parent.children) {
      yield { shape, parent, ancestors };
      if (shape instanceof Group) yield* this.locations(shape, [...ancestors, shape]);
    }
  }

  get count(): number { return [...this.locations()].length; }

  private find(id: string): Location | undefined {
    for (const entry of this.locations()) if (entry.shape.id === id) return entry;
    return undefined;
  }

  locate(id: string): Location {
    const entry = this.find(id);
    if (!entry) throw new Error("no such shape: " + id);
    return entry;
  }

  private ensureAvailable(id: string): void {
    if (this.find(id) || this.attributes.get("id") === id) throw new Error("id already exists: " + id);
  }

  container(id: string): Group {
    const entry = this.find(id);
    if (!entry) throw new Error("no such container: " + id);
    if (!(entry.shape instanceof Group)) throw new Error("not a container: " + id);
    return entry.shape;
  }

  parentLabel(parent: Group): string { return parent === this.canvas ? "svg" : parent.label; }

  add(shape: Shape, containerId?: string): void {
    const added = new Set<string>();
    const check = (node: Shape): void => {
      this.ensureAvailable(node.id);
      if (added.has(node.id)) throw new Error("id already exists: " + node.id);
      added.add(node.id);
      node.children.forEach(check);
    };
    check(shape);
    const parent = containerId === undefined ? this.canvas : this.container(containerId);
    parent.insert(shape);
  }

  delete(id: string): void {
    const { shape, parent } = this.locate(id);
    parent.remove(shape);
  }

  group(id: string, ids: readonly string[]): Group {
    this.ensureAvailable(id);
    const group = new Group(id);
    if (!ids.length) throw new Error("group requires at least one shape");
    const selected = new Set(ids);
    if (selected.size !== ids.length) throw new Error("duplicate group member");
    for (const member of ids) this.locate(member);
    const ordered = [...this.locations()].filter(entry => selected.has(entry.shape.id));
    for (const entry of ordered) {
      const ancestor = entry.ancestors.find(g => g !== this.canvas && selected.has(g.id));
      if (ancestor) throw new Error("cannot group a container into its own descendant: " + ancestor.id);
    }
    // Replace the earliest selected branch in the deepest shared parent.
    const first = ordered[0]!;
    const common = first.ancestors.filter(g => ordered.every(entry => entry.ancestors.includes(g))).at(-1)!;
    const branch = first.ancestors[first.ancestors.indexOf(common) + 1] ?? first.shape;
    common.insert(group, common.children.indexOf(branch));
    for (const { shape, parent } of ordered) {
      parent.remove(shape);
      group.insert(shape);
    }
    return group;
  }

  ungroup(id: string): void {
    const { shape, parent } = this.locate(id);
    if (!(shape instanceof Group)) throw new Error("not a container: " + id);
    shape.assertUngroupable();
    if (parent === this.canvas) throw new Error("cannot ungroup top-level container: " + id);
    let index = parent.children.indexOf(shape);
    parent.remove(shape);
    for (const child of [...shape.children]) {
      shape.remove(child);
      parent.insert(child, index++);
    }
  }

  addTo(groupId: string, id: string): void {
    const group = this.container(groupId);
    const { shape, parent } = this.locate(id);
    if (group === shape || this.locate(groupId).ancestors.some(g => g === shape)) {
      throw new Error("cannot move a container into its own descendant: " + id);
    }
    parent.remove(shape);
    group.insert(shape);
  }

  reorder(id: string, front: boolean): void {
    const { shape, parent } = this.locate(id);
    parent.remove(shape);
    parent.insert(shape, front ? parent.children.length : 0);
  }

  tree(id?: string, suffix: (shape: Shape) => string = () => ""): string {
    const start = id === undefined ? this.canvas : this.locate(id).shape;
    const lines = [(start === this.canvas ? "svg (" + this.size + ")" : start.summary) + suffix(start)];
    const visit = (shape: Shape, prefix: string): void => {
      shape.children.forEach((child, index) => {
        const last = index === shape.children.length - 1;
        lines.push(prefix + (last ? "└── " : "├── ") + child.summary + suffix(child));
        visit(child, prefix + (last ? "    " : "│   "));
      });
    };
    visit(start, "");
    return lines.join("\n");
  }
}
