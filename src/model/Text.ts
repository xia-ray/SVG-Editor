import { Shape } from "./Shape";
import { SvgValue } from "./SvgValue";

export class Text extends Shape {
  readonly tag = "text";
  private value = "";

  constructor(id: string) { super(id, ["x", "y"], ["x"], ["y"]); }

  override get content(): string { return this.value; }

  override set(key: string, value: string): void {
    if (key === "text") this.value = SvgValue.xml(value);
    else super.set(key, value);
  }

  protected blank(): Text {
    const copy = new Text(this.id);
    copy.value = this.value;
    return copy;
  }

  protected override geometrySummary(): string {
    return "(" + this.coordinate("x") + "," + this.coordinate("y") + ") " + JSON.stringify(this.value);
  }

  override details(parent: string): string {
    return super.details(parent) + "\n  text=" + JSON.stringify(this.value);
  }
}
