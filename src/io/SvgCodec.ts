import { SaxesParser } from "saxes";
import { Drawing } from "../model/Drawing";
import { Group } from "../model/Group";
import { Shape } from "../model/Shape";
import { Registry } from "../api/Registry";
import { SvgValue } from "../model/SvgValue";
import { Text } from "../model/Text";

interface Element {
  tag: string;
  attributes: Map<string, string>;
  children: Element[];
  content: string;
}

export class SvgCodec {
  constructor(private readonly registry: Registry) {}

  private static readonly namespace = "http://www.w3.org/2000/svg";

  decode(xml: string): { drawing: Drawing; warnings: string[] } {
    const parser = new SaxesParser({ xmlns: true });
    const reserved = new Set<string>();
    const stack: Element[] = [];
    let root: Element | undefined;
    parser.on("doctype", () => { throw new Error("unsupported SVG document type declaration"); });
    parser.on("opentag", tag => {
      if (tag.uri && tag.uri !== SvgCodec.namespace) throw new Error("unsupported namespace: " + tag.uri);
      const attributes = new Map(Object.values(tag.attributes).map(attr => [attr.name, attr.value]));
      const id = attributes.get("id");
      if (id) {
        if (reserved.has(id)) throw new Error("id already exists: " + id);
        reserved.add(id);
      }
      const element = { tag: tag.local, attributes, children: [], content: "" };
      const parent = stack.at(-1);
      if (parent) parent.children.push(element);
      else root = element;
      stack.push(element);
    });
    const append = (value: string): void => {
      const element = stack.at(-1);
      if (element) element.content += value;
    };
    parser.on("text", append);
    parser.on("cdata", append);
    parser.on("closetag", () => { stack.pop(); });
    parser.write(xml).close();
    if (!root || root.tag !== "svg") throw new Error("expected an svg root element");
    const dimension = (name: string, fallback: number): number => {
      const value = root!.attributes.get(name);
      return value === undefined ? fallback : SvgValue.number(value.replace(/px$/, ""));
    };
    const drawing = new Drawing(dimension("width", 800), dimension("height", 600));
    for (const [key, value] of root.attributes) {
      if (!["width", "height", "xmlns"].includes(key)) drawing.importAttribute(key, value);
    }

    const warnings: string[] = [];
    const counters = new Map<string, number>();
    const build = (element: Element): Shape => {
      let id = element.attributes.get("id");
      if (!id) {
        let next = counters.get(element.tag) ?? 1;
        do { id = element.tag + next++; } while (reserved.has(id));
        counters.set(element.tag, next);
        reserved.add(id);
        warnings.push("warning: assigned id " + id + " to unnamed <" + element.tag + ">");
      }
      const provider = this.registry.reader(element.tag, element.attributes.get("data-kind"));
      const shape = provider.empty(id);
      if (shape.id !== id || shape.tag !== element.tag) throw new Error("invalid shape provider: " + provider.name);
      for (const [key, value] of element.attributes) {
        if (key !== "id" && !(key === "data-kind" && shape.kind !== shape.tag)) shape.importAttribute(key, value);
      }
      if (shape instanceof Text) shape.set("text", element.content);
      else if (element.content.trim()) throw new Error("unexpected text in <" + element.tag + ">");
      for (const child of element.children) {
        if (!(shape instanceof Group)) throw new Error("unexpected child of <" + element.tag + ">");
        shape.insert(build(child));
      }
      provider.validate?.(shape);
      return shape;
    };
    if (root.content.trim()) throw new Error("unexpected text in <svg>");
    for (const element of root.children) drawing.root.insert(build(element));
    return { drawing, warnings };
  }

  private escape(value: string): string {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("\r", "&#13;");
  }

  private attributes(entries: Iterable<[string, string]>): string {
    return [...entries].map(([key, value]) => {
      const escaped = this.escape(value).replaceAll("\n", "&#10;").replaceAll("\t", "&#9;");
      return " " + key + '="' + escaped + '"';
    }).join("");
  }

  encode(drawing: Drawing): string {
    const root = new Map([["xmlns", SvgCodec.namespace], ["width", String(drawing.width)],
      ["height", String(drawing.height)], ...drawing.attributes]);
    const lines = ['<?xml version="1.0" encoding="UTF-8"?>', "<svg" + this.attributes(root) + ">"];
    const visit = (shape: Shape, indent: string): void => {
      const attrs = new Map([["id", shape.id], ...shape.entries]);
      if (shape.kind !== shape.tag) attrs.set("data-kind", shape.kind);
      const start = indent + "<" + shape.tag + this.attributes(attrs);
      if (shape instanceof Text) lines.push(start + ">" + this.escape(shape.content) + "</text>");
      else if (!shape.children.length) lines.push(start + "/>");
      else {
        lines.push(start + ">");
        for (const child of shape.children) visit(child, indent + "  ");
        lines.push(indent + "</" + shape.tag + ">");
      }
    };
    for (const child of drawing.root.children) visit(child, "  ");
    lines.push("</svg>", "");
    return lines.join("\n");
  }
}
