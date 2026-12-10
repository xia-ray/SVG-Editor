import { SaxesParser } from "saxes";

export interface ElementRange {
  name: string;
  start: number;
  nameEnd: number;
  end: number;
  children: ElementRange[];
}

export class Outline {
  parse(source: string): ElementRange[] {
    const roots: ElementRange[] = [], stack: ElementRange[] = [];
    const parser = new SaxesParser();
    let start = 0;
    parser.on("opentagstart", () => { start = source.lastIndexOf("<", parser.position - 1); });
    parser.on("opentag", tag => {
      const name = tag.name + (tag.attributes.id ? "#" + tag.attributes.id : "");
      const node = { name, start, nameEnd: start + 1 + tag.name.length, end: 0, children: [] };
      (stack.at(-1)?.children ?? roots).push(node);
      stack.push(node);
    });
    parser.on("closetag", () => { stack.pop()!.end = parser.position; });
    try { parser.write(source).close(); }
    catch { return []; }
    return roots;
  }
}
