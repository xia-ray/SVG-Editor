import { Shape } from "./Shape";

export class Group extends Shape {
  readonly tag = "g";
  private readonly members: Shape[] = [];

  constructor(id: string) { super(id, [], [], []); }

  override get children(): readonly Shape[] { return this.members; }

  insert(shape: Shape, at = this.members.length): void { this.members.splice(at, 0, shape); }

  remove(shape: Shape): void {
    const at = this.members.indexOf(shape);
    if (at < 0) throw new Error("no such child: " + shape.id);
    this.members.splice(at, 1);
  }

  assertUngroupable(): void {}

  protected blank(): Group {
    const copy = new Group(this.id);
    for (const child of this.members) copy.insert(child.clone());
    return copy;
  }
}
