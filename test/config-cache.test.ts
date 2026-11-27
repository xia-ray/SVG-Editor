import { createBuiltinRegistry } from '../src/Command/createBuiltinRegistry.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Graph } from '../src/Graph/Graph.js';
import { NumberAttr } from '../src/Graph/NumberAttr.js';
import { StringAttr } from '../src/Graph/StringAttr.js';
import { ShapeAttr } from '../src/Graph/ShapeAttr.js';
import { RectConfig } from '../src/Graph/RectConfig.js';
import { CircleConfig } from '../src/Graph/CircleConfig.js';
import { EllipseConfig } from '../src/Graph/EllipseConfig.js';
import { LineConfig } from '../src/Graph/LineConfig.js';
import { TextConfig } from '../src/Graph/TextConfig.js';
import { GroupConfig } from '../src/Graph/GroupConfig.js';
import { XmlElement } from '../src/Graph/XmlElement.js';
import { createShape } from './builtins.js';
import { Session } from '../src/Session/Session.js';
import { Document } from '../src/Document/Document.js';
import { CreateAction } from '../src/Action/CreateAction.js';
import { SetAction } from '../src/Action/SetAction.js';
import { parseCommand } from './builtins.js';
import { encodeSvg } from '../src/Document/SvgCodec.js';
import { decodeSvg } from './builtins.js';
import { saveSvg } from '../src/Document/SvgStorage.js';
import { readSvg } from './builtins.js';

const storage = { read: readSvg, save: saveSvg };
const session = () =>
  new Session(new Graph(), new Document(undefined, storage), createBuiltinRegistry());

test('configs compose typed nullable attributes and creation resolves defaults for every shape', () => {
  const configs = [
    new RectConfig(),
    new CircleConfig(),
    new EllipseConfig(),
    new LineConfig(),
    new TextConfig(),
    new GroupConfig(),
  ];
  const editor = session();
  configs.forEach((config, index) => {
    assert.ok(
      config.attributes().every((attr) => attr instanceof ShapeAttr && attr.value === null),
    );
    editor.Execute(new CreateAction(`s${index}`, config));
    const shape = editor.graph.find(`s${index}`);
    assert.ok(Object.values(shape.geometryValues()).every((value) => value === 0));
    assert.equal(shape.getAttribute('fill'), undefined);
    assert.equal(shape.toSvgElement(), shape.toSvgElement());
  });
  assert.equal(editor.graph.find('s4').getAttribute('text'), '');
  assert.throws(() => parseCommand('create circle c 1 2', () => {}), /invalid parameters/);
  assert.throws(() => parseCommand('set c r nope', () => {}), /invalid number/);
});

test('partial config attributes change only supplied fields and undo restores values and style absence', () => {
  const editor = session();
  editor.Execute(new CreateAction('c', new CircleConfig({ cx: 1, cy: 2, r: 3 })));
  const before = encodeSvg(editor.graph);
  const config = new CircleConfig({ r: 5, fill: 'red', strokeWidth: 0 });
  const action = new SetAction('c', config.attributes());
  editor.Execute(action);
  const after = encodeSvg(editor.graph);
  assert.equal(editor.graph.find('c').getAttribute('cx'), '1');
  assert.equal(editor.graph.find('c').getAttribute('r'), '5');
  assert.equal(editor.graph.find('c').getAttribute('stroke-width'), '0');
  editor.Undo();
  assert.equal(encodeSvg(editor.graph), before);
  editor.Redo();
  assert.equal(encodeSvg(editor.graph), after);
  editor.Undo();
  assert.equal(encodeSvg(editor.graph), before);
});

test('multi-attribute validation is atomic and failed edits leave revisions and history untouched', () => {
  const editor = session();
  editor.Execute(new CreateAction('r', new RectConfig({ width: 10, height: 20 })));
  const root = editor.graph.toSvgElement();
  const shape = editor.graph.find('r').toSvgElement();
  const before = encodeSvg(editor.graph);
  const revision = root.revision;
  const childRevision = shape.revision;
  const cursor = editor.historyCursor;
  assert.throws(
    () =>
      editor.Execute(new SetAction('r', [new NumberAttr('x', 99), new NumberAttr('width', -1)])),
    /non-negative/,
  );
  assert.throws(
    () => editor.Execute(new SetAction('r', [new NumberAttr('r', 5)])),
    /unknown attribute/,
  );
  assert.throws(
    () => editor.Execute(new SetAction('r', [new NumberAttr('x', Infinity)])),
    /invalid x/,
  );
  assert.equal(encodeSvg(editor.graph), before);
  assert.equal(root.revision, revision);
  assert.equal(shape.revision, childRevision);
  assert.equal(editor.historyCursor, cursor);
});

test('serialization caches reuse clean subtrees and invalidate edited ancestors through undo and redo', () => {
  const editor = session();
  for (const line of ['create g g', 'create rect r 1 2 3 4 in g', 'create circle c 1 2 3'])
    parseCommand(line, () => {})!.Execute(editor, storage);
  const root = editor.graph.toSvgElement();
  const group = editor.graph.find('g').toSvgElement();
  const leaf = editor.graph.find('r').toSvgElement();
  const sibling = editor.graph.find('c').toSvgElement();
  const original = encodeSvg(editor.graph);
  const revisions = [root, group, leaf, sibling].map((node) => node.revision);
  let descendantCalls = 0;
  const originalSerialize = group.serialize.bind(group);
  group.serialize = (indent = '') => {
    descendantCalls++;
    return originalSerialize(indent);
  };
  assert.equal(encodeSvg(editor.graph), original);
  assert.equal(descendantCalls, 0, 'a clean root does not traverse descendants');
  editor.Execute(new SetAction('r', [new StringAttr('fill', 'blue')]));
  [root, group, leaf].forEach((node, i) => assert.ok(node.revision > revisions[i]!));
  assert.equal(sibling.revision, revisions[3]);
  assert.equal(sibling.serializedRevision, revisions[3]);
  assert.notEqual(root.serializedRevision, root.revision);
  const modified = encodeSvg(editor.graph);
  assert.equal(root.serializedRevision, root.revision);
  assert.equal(sibling.serializedRevision, revisions[3]);
  editor.Undo();
  assert.equal(encodeSvg(editor.graph), original);
  editor.Redo();
  assert.equal(encodeSvg(editor.graph), modified);
});

test('reparent, reorder, delete, restore and canvas changes keep cached XML in graph order', () => {
  const graph = new Graph();
  graph.insert(createShape('outer', new GroupConfig()));
  graph.insert(createShape('inner', new GroupConfig()), 'outer');
  graph.insert(createShape('r', new RectConfig({ width: 2, height: 3 })), 'inner');
  graph.insert(createShape('c', new CircleConfig({ r: 4 })));
  const xml = encodeSvg(graph);
  const inner = graph.find('inner').toSvgElement();
  const leaf = graph.find('r').toSvgElement();
  const revisions = [inner.revision, leaf.revision];
  graph.reparent('inner', null);
  const moved = encodeSvg(graph);
  assert.notEqual(moved, xml);
  assert.equal(inner.revision, revisions[0]);
  assert.equal(leaf.serializedRevision, revisions[1]);
  assert.match(moved, /\n  <g id="inner">\n    <rect/);
  graph.find('r').move(10, 0);
  assert.equal(decodeSvg(encodeSvg(graph)).graph.find('r').getAttribute('x'), '10');
  graph.reorder('inner', false);
  assert.equal(graph.toSvgElement().children()[0], inner);
  const removed = graph.removeSubtree('inner');
  assert.doesNotMatch(encodeSvg(graph), /id="r"/);
  graph.restoreSubtree(removed);
  assert.match(encodeSvg(graph), /id="r"/);
  graph.find('r').move(1, 0);
  assert.equal(decodeSvg(encodeSvg(graph)).graph.find('r').getAttribute('x'), '11');
  const cached = leaf.serializedRevision;
  graph.resize(100, 200);
  assert.match(encodeSvg(graph), /viewBox="0 0 100 200"/);
  assert.equal(leaf.serializedRevision, cached);
});

test('XML takes ownership of input values and no-op updates preserve cache revisions', () => {
  const attrs = { id: 'c' };
  const child = new XmlElement('circle', attrs);
  const children = [child];
  const root = new XmlElement('svg', {}, children);
  attrs.id = 'changed';
  children.length = 0;
  const output = root.serialize();
  assert.match(output, /id="c"/);
  const revision = root.revision;
  child.update({ id: 'c' });
  assert.equal(root.revision, revision);
  assert.equal(root.serialize(), output);
  child.update({ id: 'c', r: '5' });
  assert.ok(root.revision > revision);
  assert.match(root.serialize(), /r="5"/);
});
