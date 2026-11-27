import { DOMParser } from '@xmldom/xmldom';
import type { Element } from '@xmldom/xmldom';

export interface OutlineNode {
  readonly name: string;
  readonly start: number;
  end: number;
  readonly selectionStart: number;
  readonly selectionEnd: number;
  readonly children: OutlineNode[];
}

/** Syntax-only parsing: no ID assignment, supported-shape filter or document mutation. */
export class SvgOutlineParser {
  parse(source: string): OutlineNode[] {
    try {
      if (/<!DOCTYPE/i.test(source)) return [];
      const document = new DOMParser({
        onError: (_level, message) => {
          throw new Error(message);
        },
      }).parseFromString(source, 'image/svg+xml');
      if (!document.documentElement || document.documentElement.localName !== 'svg') return [];
      const elements: Element[] = [];
      const collect = (element: Element): void => {
        elements.push(element);
        for (let child = element.firstChild; child; child = child.nextSibling)
          if (child.nodeType === 1) collect(child as Element);
      };
      collect(document.documentElement);
      const roots: OutlineNode[] = [],
        stack: OutlineNode[] = [];
      let cursor = 0,
        elementIndex = 0;
      while (cursor < source.length) {
        const start = source.indexOf('<', cursor);
        if (start < 0) break;
        const special = source.startsWith('<!--', start)
          ? '-->'
          : source.startsWith('<![CDATA[', start)
            ? ']]>'
            : source.startsWith('<?', start)
              ? '?>'
              : null;
        if (special) {
          const end = source.indexOf(special, start + 2);
          if (end < 0) return [];
          cursor = end + special.length;
          continue;
        }
        let end = start + 1,
          quote = '';
        for (; end < source.length; end++) {
          const char = source[end];
          if (quote) {
            if (char === quote) quote = '';
          } else if (char === '"' || char === "'") quote = char;
          else if (char === '>') break;
        }
        if (end === source.length) return [];
        cursor = end + 1;
        const token = source.slice(start, cursor);
        if (token.startsWith('</')) {
          const node = stack.pop();
          if (!node) return [];
          node.end = cursor;
          continue;
        }
        const element = elements[elementIndex++];
        if (!element) return [];
        const id = element.getAttribute('id');
        const name = element.tagName;
        const node: OutlineNode = {
          name: id ? `${name}#${id}` : name,
          start,
          end: cursor,
          selectionStart: start + 1,
          selectionEnd: start + 1 + name.length,
          children: [],
        };
        (stack.at(-1)?.children ?? roots).push(node);
        if (!/\/\s*>$/.test(token)) stack.push(node);
      }
      return stack.length || elementIndex !== elements.length ? [] : roots;
    } catch {
      return [];
    }
  }
}
