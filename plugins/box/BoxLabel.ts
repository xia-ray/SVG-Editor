import { TreeDecorator, Shape } from "../../src/api";
import { Box } from "./Box";

export class BoxLabel implements TreeDecorator {
  readonly name = "box-type-label";
  suffix(shape: Shape): string { return shape instanceof Box ? "(box)" : ""; }
}
