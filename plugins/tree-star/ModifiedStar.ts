import { Drawing, Shape, TreeDecorator } from "../../src/api";

export class ModifiedStar implements TreeDecorator {
  readonly name = "modified-star";
  private readonly rootKey = Symbol("svg");
  private saved?: Drawing;
  private current?: Drawing;
  private baseline = new Map<string | symbol, string>();
  private dirty = new Set<Shape>();

  // Published editor revisions are immutable. Compare each pair once per render cycle.
  suffix(shape: Shape, drawing: Drawing, saved: Drawing): string {
    if (this.saved !== saved) {
      this.baseline.clear();
      this.walk(saved, (node, key, signature) => { this.baseline.set(key, signature); return false; });
      this.saved = saved;
      this.current = undefined;
    }
    if (this.current !== drawing) {
      this.dirty.clear();
      this.walk(drawing, (node, key, signature, childChanged) => {
        const changed = childChanged || this.baseline.get(key) !== signature;
        if (changed) this.dirty.add(node);
        return changed;
      });
      this.current = drawing;
    }
    return this.dirty.has(shape) ? "*" : "";
  }

  private walk(doc: Drawing, compare: (shape: Shape, key: string | symbol, signature: string, childChanged: boolean) => boolean): void {
    const visit = (shape: Shape, parent: string | null): boolean => {
      let childChanged = false;
      for (const child of shape.children) {
        if (visit(child, shape === doc.root ? null : shape.id)) childChanged = true;
      }
      const head = shape === doc.root ? [doc.size, ...doc.attributes] : [shape.kind, shape.content, ...shape.entries];
      const signature = JSON.stringify([parent, head, shape.children.map(c => c.id)]);
      return compare(shape, shape === doc.root ? this.rootKey : shape.id, signature, childChanged);
    };
    visit(doc.root, null);
  }
}
