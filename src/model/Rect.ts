import { Shape } from "./Shape";

export class Rect extends Shape {
  readonly tag = "rect";

  constructor(id: string) {
    super(id, ["x", "y", "width", "height"], ["x"], ["y"], "fill");
  }

  protected blank(): Rect { return new Rect(this.id); }
}
