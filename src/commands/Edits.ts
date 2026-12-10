import { Drawing } from "../model/Drawing";
import { ShapeFactory } from "../model/ShapeFactory";
import { SvgValue } from "../model/SvgValue";
import { Text } from "../model/Text";
import { Feedback } from "./EditCommand";

export class Edits {
  static create(drawing: Drawing, [type, id, ...params]: string[]): Feedback {
    const inGroup = params.length >= 2 && params.at(-2) === "in";
    const parent = inGroup ? params.splice(-2)[1] : undefined;
    const shape = ShapeFactory.create(type!, id!, params);
    drawing.add(shape, parent);
    return { done: shape.label + " created" + (parent === undefined ? "" : " in g#" + parent),
      undone: shape.label + " deleted" };
  }

  static delete(drawing: Drawing, [id]: string[]): Feedback {
    const { shape, parent } = drawing.locate(id!);
    drawing.delete(id!);
    return { done: shape.label + " deleted", undone: shape.label + " restored into " + drawing.parentLabel(parent) };
  }

  static move(drawing: Drawing, [id, x, y]: string[]): Feedback {
    const dx = SvgValue.number(x!), dy = SvgValue.number(y!);
    const { shape } = drawing.locate(id!);
    const old = shape.position;
    shape.move(dx, dy);
    return { done: shape.label + " moved " + (shape.position ? "to " + shape.position : "by (" + dx + "," + dy + ")"),
      undone: shape.label + " moved back " + (old ? "to " + old : "by (" + -dx + "," + -dy + ")") };
  }

  static scale(drawing: Drawing, [id, value]: string[]): Feedback {
    const { shape } = drawing.locate(id!);
    const factor = SvgValue.number(value!);
    shape.scale(factor);
    return { done: shape.label + " scaled by " + factor, undone: shape.label + " restored to previous size and position" };
  }

  static set(drawing: Drawing, [id, key, value]: string[]): Feedback {
    const { shape } = drawing.locate(id!);
    const isContent = shape instanceof Text && key === "text";
    const old = isContent ? shape.content : shape.attribute(key!);
    shape.set(key!, value!);
    const format = (v: string): string => shape.label + " updated: " + key + "=" + (isContent ? JSON.stringify(v) : v);
    return { done: format(isContent ? shape.content : shape.attribute(key!)!),
      undone: old === undefined ? shape.label + " cleared: " + key : format(old) };
  }

  static group(drawing: Drawing, [id, ...members]: string[]): Feedback {
    const group = drawing.group(id!, members);
    return { done: group.label + " created with " + members.length + " children", undone: group.label + " grouping undone" };
  }

  static ungroup(drawing: Drawing, [id]: string[]): Feedback {
    drawing.ungroup(id!);
    return { done: "g#" + id + " ungrouped", undone: "g#" + id + " restored" };
  }

  static addTo(drawing: Drawing, [gid, id]: string[]): Feedback {
    const { shape, parent } = drawing.locate(id!);
    drawing.addTo(gid!, id!);
    return { done: shape.label + " moved into g#" + gid, undone: shape.label + " restored into " + drawing.parentLabel(parent) };
  }

  static reorder(drawing: Drawing, id: string, front: boolean): Feedback {
    const { shape } = drawing.locate(id);
    drawing.reorder(id, front);
    return { done: shape.label + " moved to " + (front ? "front" : "back"), undone: shape.label + " order restored" };
  }
}
