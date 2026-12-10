import { Rect, Shape, ShapeProvider, SvgValue, Text } from "../../src/api";
import { Box } from "./Box";

export class BoxProvider implements ShapeProvider {
  readonly name = "box";
  readonly tag = "g";

  empty(id: string): Box { return new Box(id); }

  create(id: string, args: readonly string[]): Box {
    if (args.length !== 5) throw new Error("invalid parameters for box");
    const [x, y, width, height, label] = args;
    const box = this.empty(id);
    const frame = new Rect(id + "-rect");
    frame.set("x", x!);
    frame.set("y", y!);
    frame.set("width", width!);
    frame.set("height", height!);
    frame.set("fill", "#4a90d9");
    const caption = new Text(id + "-label");
    caption.set("x", String(SvgValue.number(x!) + 20));
    caption.set("y", String(SvgValue.number(y!) + SvgValue.number(height!) / 2 + 5));
    caption.set("text", label!);
    box.insert(frame);
    box.insert(caption);
    return box;
  }

  validate(shape: Shape): void {
    if (!(shape instanceof Box)) throw new Error("invalid box type: " + shape.id);
    // Both getters verify the required ID, type and immediate parent.
    void shape.frame;
    void shape.caption;
  }
}
