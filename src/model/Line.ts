import { Shape } from "./Shape";

export class Line extends Shape {
  readonly tag = "line";

  constructor(id: string) {
    super(id, ["x1", "y1", "x2", "y2"], ["x1", "x2"], ["y1", "y2"], "stroke");
  }

  protected blank(): Line { return new Line(this.id); }

  protected override geometrySummary(): string {
    return "(" + this.coordinate("x1") + "," + this.coordinate("y1") + ") -> (" +
      this.coordinate("x2") + "," + this.coordinate("y2") + ")";
  }
}
