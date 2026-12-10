import { Group, Rect, Text } from "../../src/api";

export class Box extends Group {
  override get kind(): string { return "box"; }
  override get summary(): string { return super.summary.replace(/^box#/, "g#"); }
  override get creationMessage(): string {
    return this.label + " created (g#" + this.id + " + " + this.frame.label + " + " + this.caption.label + ")";
  }

  get frame(): Rect {
    const child = this.children.find(c => c.id === this.id + "-rect");
    if (!(child instanceof Rect)) throw new Error("invalid box " + this.id + ": requires rect#" + this.id + "-rect");
    return child;
  }

  get caption(): Text {
    const child = this.children.find(c => c.id === this.id + "-label");
    if (!(child instanceof Text)) throw new Error("invalid box " + this.id + ": requires text#" + this.id + "-label");
    return child;
  }

  override assertUngroupable(): void { throw new Error("cannot ungroup composite shape: " + this.id); }

  protected override blank(): Box {
    const copy = new Box(this.id);
    for (const child of this.children) copy.insert(child.clone());
    return copy;
  }
}
