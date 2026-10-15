/** Typed values shared by config composition, actions and undo state. */
export type GeometryAttribute =
  'x' | 'y' | 'width' | 'height' | 'cx' | 'cy' | 'r' | 'rx' | 'ry' | 'x1' | 'y1' | 'x2' | 'y2';
export type AttributeName = GeometryAttribute | 'stroke-width' | 'fill' | 'stroke' | 'text';
export abstract class ShapeAttr {
  abstract readonly name: AttributeName;
  abstract readonly value: number | string | null;
}
