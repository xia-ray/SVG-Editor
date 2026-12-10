import { ShapeProvider, Shape, Text } from "../../src/api";

export class StandardShape implements ShapeProvider {
  constructor(readonly name: string, private readonly Type: new(id: string) => Shape) {}
  get tag(): string { return this.name; }
  empty(id: string): Shape { return new this.Type(id); }

  create(id: string, args: readonly string[]): Shape {
    const shape = this.empty(id);
    const count = shape.geometry.length;
    const required = count + Number(shape instanceof Text);
    if (args.length < required || args.length > required + Number(Boolean(shape.paint))) {
      throw new Error("invalid parameters for " + this.name);
    }
    shape.geometry.forEach((key, i) => shape.set(key, args[i]!));
    if (shape instanceof Text) shape.set("text", args[count]!);
    else if (shape.paint && args[count] !== undefined) shape.set(shape.paint, args[count]);
    return shape;
  }
}
