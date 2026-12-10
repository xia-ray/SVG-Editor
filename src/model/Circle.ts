import { Shape } from "./Shape";

export class Circle extends Shape {
  readonly tag = "circle";

  constructor(id: string) {
    super(id, ["cx", "cy", "r"], ["cx"], ["cy"], "fill");
  }

  protected blank(): Circle { return new Circle(this.id); }
}
