import test from 'node:test';
import assert from 'node:assert/strict';
import { SvgOutlineParser } from '../extensions/svg-tools/src/SvgOutlineParser.js';

test('SVG syntax outline preserves root, nested groups, arbitrary tags and unnamed leaves with exact ranges', () => {
  const source =
    '<svg>\n  <g id="scene"><g><path id="p" d="M0 0"/></g><text>hello</text></g>\n</svg>';
  const [root] = new SvgOutlineParser().parse(source);
  assert.equal(root!.name, 'svg');
  const group = root!.children[0]!;
  assert.equal(group.name, 'g#scene');
  assert.equal(group.children[0]!.name, 'g');
  const path = group.children[0]!.children[0]!;
  assert.equal(path.name, 'path#p');
  assert.equal(group.children[1]!.name, 'text');
  assert.equal(source.slice(path.start, path.end), '<path id="p" d="M0 0"/>');
  assert.equal(source.slice(path.selectionStart, path.selectionEnd), 'path');
  assert.equal(source.slice(root!.start, root!.end), source);
});

test('outline reparses edits, ignores comment/CDATA markup and handles quoted greater-than signs', () => {
  const parser = new SvgOutlineParser();
  const source =
    '<svg><!-- <bad/> --><text id="a" data-x="a>b"><![CDATA[<not-an-element>]]></text><?info x?></svg>';
  const [root] = parser.parse(source);
  assert.equal(root!.children.length, 1);
  assert.equal(root!.children[0]!.name, 'text#a');
  assert.equal(
    source.slice(root!.children[0]!.start, root!.children[0]!.end),
    '<text id="a" data-x="a>b"><![CDATA[<not-an-element>]]></text>',
  );
  assert.equal(
    parser.parse(source.replace('id="a"', 'id="updated"'))[0]!.children[0]!.name,
    'text#updated',
  );
});

test('incomplete or invalid XML clears the outline and a subsequent valid edit recovers', () => {
  const parser = new SvgOutlineParser();
  for (const source of [
    '',
    '<svg><g>',
    '<svg><g></svg>',
    '<svg><text x="unfinished',
    '<svg><!-- unfinished',
    '<other/>',
    '<!DOCTYPE svg><svg/>',
  ])
    assert.deepEqual(parser.parse(source), []);
  assert.equal(parser.parse('<svg><g/></svg>')[0]!.children[0]!.name, 'g');
});
