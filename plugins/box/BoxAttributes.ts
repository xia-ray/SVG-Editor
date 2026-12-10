import { AttributeHandler, Feedback, Shape } from "../../src/api";
import { Box } from "./Box";

export class BoxAttributes implements AttributeHandler {
  readonly name = "box-attributes";

  handles(shape: Shape, attr: string): boolean { return shape instanceof Box && (attr === "fill" || attr === "label"); }

  apply(shape: Shape, attr: string, value: string): Feedback {
    if (!(shape instanceof Box) || !this.handles(shape, attr)) throw new Error("unsupported box attribute: " + attr);
    if (attr === "label") {
      const old = shape.caption.content;
      shape.caption.set("text", value);
      return { done: shape.label + " label updated: " + JSON.stringify(value),
        undone: shape.label + " label restored: " + JSON.stringify(old) };
    }
    const old = shape.frame.attribute("fill");
    shape.frame.set("fill", value);
    return { done: shape.label + " fill propagated to " + shape.frame.id,
      undone: shape.label + " fill restored: " + (old ?? "(unset)") };
  }
}
