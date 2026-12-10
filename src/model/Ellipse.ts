import { Shape } from "./Shape";

export class Ellipse extends Shape {
  readonly tag = "ellipse";

  constructor(id: string) {
    super(id, ["cx", "cy", "rx", "ry"], ["cx"], ["cy"], "fill");
  }

  protected blank(): Ellipse { return new Ellipse(this.id); }
}
