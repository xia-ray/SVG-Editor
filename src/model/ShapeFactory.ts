import { Shape } from "./Shape";
import { Circle } from "./Circle";
import { Ellipse } from "./Ellipse";
import { Group } from "./Group";
import { Line } from "./Line";
import { Rect } from "./Rect";
import { Text } from "./Text";

export class ShapeFactory {
  private static readonly types = new Map<string, new (id: string) => Shape>([
    ["rect", Rect], ["circle", Circle], ["ellipse", Ellipse],
    ["line", Line], ["text", Text], ["g", Group],
  ]);

  static empty(type: string, id: string): Shape {
    const Type = this.types.get(type);
    if (!Type) throw new Error("unknown shape type: " + type + " (is the plugin loaded?)");
    return new Type(id);
  }

  static create(type: string, id: string, args: readonly string[]): Shape {
    const shape = this.empty(type, id);
    const count = shape.geometry.length;
    const required = count + Number(shape instanceof Text);
    if (args.length < required || args.length > required + Number(Boolean(shape.paint))) {
      throw new Error("invalid parameters for " + type);
    }
    shape.geometry.forEach((key, i) => shape.set(key, args[i]!));
    if (shape instanceof Text) shape.set("text", args[count]!);
    else if (shape.paint && args[count] !== undefined) shape.set(shape.paint, args[count]);
    return shape;
  }
}
