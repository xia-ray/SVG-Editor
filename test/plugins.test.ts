import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { createBuiltinRegistry } from '../src/Command/createBuiltinRegistry.js';
import { PluginHost } from '../src/Plugin/PluginHost.js';
import { PluginLoader } from '../src/Plugin/PluginLoader.js';
import { NodeDirectoryReader } from '../src/Plugin/NodeDirectoryReader.js';
import { parseCommand } from './builtins.js';
import { encodeSvg } from '../src/Document/SvgCodec.js';
import { decodeSvg } from './builtins.js';
import { main } from '../src/main.js';
import { StringAttr, NumberAttr, QueryCommand, SvgShape } from '../src/Extension/index.js';
import type {
  Plugin,
  PluginContext,
  PluginManifest,
  AttributeHandler,
  ModelView,
  ShapeView,
  ChangeBuilder,
  DirectoryReader,
  ShapeConfig,
} from '../src/Extension/index.js';
import type { Session } from '../src/Session/Session.js';
import { StatsPlugin } from '../plugins/stats/StatsPlugin.js';
import { DirPlugin } from '../plugins/dir/DirPlugin.js';
import { BoxPlugin } from '../plugins/shape-box/BoxPlugin.js';
import { BoxProvider } from '../plugins/shape-box/BoxProvider.js';
import { ModifiedStarPlugin } from '../plugins/modified-star/ModifiedStarPlugin.js';

const manifest = (name: string): PluginManifest =>
  JSON.parse(readFileSync(`plugins/${name}/package.json`, 'utf8'));
const temporary: string[] = [];
const temp = () => {
  const path = mkdtempSync(join(tmpdir(), 'svg-p2-'));
  temporary.push(path);
  return path;
};
test.after(() => temporary.forEach((path) => rmSync(path, { recursive: true, force: true })));

function runtime(directory: DirectoryReader = { read: () => [] }) {
  const errors: string[] = [];
  const registry = createBuiltinRegistry((line) => errors.push(line));
  const host = new PluginHost(registry, directory, '/fixture', (line) => errors.push(line));
  let session: Session | null = null;
  let saved = '';
  let failSave = false;
  const store = {
    read: () => decodeSvg(saved, registry),
    save: (graph: Session['graph']) => {
      if (failSave) throw new Error('cannot write file');
      saved = encodeSvg(graph);
    },
  };
  return {
    registry,
    host,
    errors,
    store,
    get session() {
      assert.ok(session);
      return session;
    },
    get saved() {
      return saved;
    },
    set failSave(value: boolean) {
      failSave = value;
    },
    run(line: string): string[] {
      const output: string[] = [];
      const invocation = parseCommand(line, (message) => output.push(message), registry);
      if (invocation) {
        const result = invocation.Execute(session, store);
        session = result.session;
        output.push(...result.output);
      }
      return output;
    },
    snapshot() {
      assert.ok(session);
      return {
        xml: encodeSvg(session.graph),
        cursor: session.historyCursor,
        length: session.historyLength,
        blocked: session.historyBlocked,
        path: session.document.path,
        revision: session.graph.toSvgElement().revision,
        dirtyTree: this.run('tree').join('\n'),
      };
    },
  };
}

test('optional commands register independently, contribute help and work without changing history', async () => {
  const app = runtime();
  assert.throws(() => app.run('stats'), /unknown command: stats/);
  assert.throws(() => app.run('dir'), /unknown command: dir/);
  await app.host.load(new DirPlugin(), manifest('dir'));
  assert.deepEqual(app.run('dir'), ['(empty directory)']);
  assert.ok(app.run('help').includes('dir'));
  assert.ok(!app.run('help').includes('stats'));
  await app.host.load(new StatsPlugin(), manifest('stats'));
  assert.throws(() => app.run('stats'), /no document/);
  app.run('init');
  assert.deepEqual(app.run('stats'), ['(total 0, containers 0)']);
  [
    'create g outer',
    'create text t 1 2 "hello" in outer',
    'create circle c 1 2 3',
    'create rect r 1 2 3 4 in outer',
    'create g empty',
  ].forEach((line) => app.run(line));
  const before = app.snapshot();
  assert.deepEqual(app.run('stats'), ['text: 1  rect: 1  circle: 1  (total 3, containers 2)']);
  app.run('dir');
  assert.deepEqual(app.snapshot(), before);
  assert.throws(() => app.run('stats extra'), /usage: stats/);
  assert.throws(() => app.run('dir extra'), /usage: dir/);
});

test('directory fake covers hidden entries, stable sorting, special entries, failures and redo preservation', async () => {
  let fail = false;
  const app = runtime({
    read(path) {
      assert.equal(path, '/fixture');
      if (fail) throw new Error('denied');
      return [
        { kind: 'file', name: 'z' },
        { kind: 'directory', name: 'b' },
        { kind: 'file', name: '.hidden' },
        { kind: 'directory', name: 'a' },
        { kind: 'link', name: 'link' },
        { kind: 'other', name: 'pipe' },
      ];
    },
  });
  await app.host.load(new DirPlugin(), manifest('dir'));
  const expected = [
    '[DIR]  a',
    '[DIR]  b',
    '[FILE]  .hidden',
    '[FILE]  z',
    '[LINK]  link',
    '[OTHER]  pipe',
  ];
  assert.deepEqual(app.run('dir'), expected);
  assert.deepEqual(app.run('dir'), expected);
  app.run('init');
  app.run('create rect r 1 2 3 4');
  app.run('set r fill red');
  app.run('undo');
  const before = app.snapshot();
  app.run('dir');
  fail = true;
  assert.throws(() => app.run('dir'), /cannot read directory: \/fixture/);
  assert.deepEqual(app.snapshot(), before);
  app.run('redo');
  assert.equal(app.session.graph.find('r').getAttribute('fill'), 'red');
});

test('real directory adapter includes direct children only and preserves cwd', async () => {
  const path = temp();
  mkdirSync(join(path, 'b'));
  mkdirSync(join(path, 'a'));
  writeFileSync(join(path, 'z.txt'), '');
  writeFileSync(join(path, '.hidden'), '');
  writeFileSync(join(path, 'a', 'nested'), '');
  const registry = createBuiltinRegistry();
  const host = new PluginHost(registry, new NodeDirectoryReader(), path, assert.fail);
  await host.load(new DirPlugin(), manifest('dir'));
  const cwd = process.cwd();
  const result = registry
    .command('dir')
    .parse([])
    .Execute(null, {
      read: () => assert.fail('unexpected read'),
      save: () => assert.fail('unexpected save'),
    });
  assert.equal(result.session, null);
  assert.deepEqual(result.output, ['[DIR]  a', '[DIR]  b', '[FILE]  .hidden', '[FILE]  z.txt']);
  assert.equal(process.cwd(), cwd);
});

test('box uses public shape creation, has derived IDs, supports nested movement and type decoration', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  await app.host.load(new StatsPlugin(), manifest('stats'));
  app.run('init');
  assert.match(app.run('create box n 120 100 160 60 "开始"')[0]!, /box#n created/);
  app.run('create box nested 1 2 3 4 "nested" in n');
  assert.deepEqual(app.run('stats'), ['rect: 2  text: 2  (total 4, containers 2)']);
  assert.match(app.run('tree')[0]!, /g#n \(box\)/);
  app.run('move n 0 100');
  assert.equal(app.session.graph.find('n-rect').getAttribute('y'), '200');
  assert.equal(app.session.graph.find('nested-label').getAttribute('y'), '137');
  app.run('undo');
  assert.equal(app.session.graph.find('nested-label').getAttribute('y'), '37');
  app.run('redo');
  assert.throws(() => app.run('ungroup n'), /cannot ungroup composite shape: n/);
});

test('box fill and label are each one exact undo unit; fallback remains shape-specific', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  app.run('init');
  app.run('create box n 1 2 3 4 "original"');
  for (const line of ['set n fill #f5a623', 'set n label "处理数据 v2"']) {
    const before = encodeSvg(app.session.graph),
      cursor = app.session.historyCursor;
    app.run(line);
    const after = encodeSvg(app.session.graph);
    assert.equal(app.session.historyCursor, cursor + 1);
    app.run('undo');
    assert.equal(encodeSvg(app.session.graph), before);
    app.run('redo');
    assert.equal(encodeSvg(app.session.graph), after);
  }
  assert.equal(app.session.graph.find('n-rect').getAttribute('fill'), '#f5a623');
  assert.equal(app.session.graph.find('n-label').getAttribute('text'), '处理数据 v2');
  app.run('set n-rect fill blue');
  assert.throws(() => app.run('set n-rect label bad'), /unknown attribute: label/);
});

test('derived-ID collisions and protected structural edits are atomic, including redo branch', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  app.run('init');
  app.run('create rect conflict-label 1 2 3 4');
  let before = app.snapshot();
  assert.throws(
    () => app.run('create box conflict 1 2 3 4 "x"'),
    /id already exists: conflict-label/,
  );
  assert.deepEqual(app.snapshot(), before);
  app.run('create box n 1 2 3 4 "title"');
  app.run('create g other');
  app.run('set n fill red');
  app.run('undo');
  before = app.snapshot();
  for (const line of [
    'delete n-rect',
    'addto other n-label',
    'group forbidden n-rect',
    'ungroup n',
  ]) {
    assert.throws(() => app.run(line), /composite/);
    assert.deepEqual(app.snapshot(), before);
  }
  app.run('redo');
  const complete = encodeSvg(app.session.graph);
  app.run('delete n');
  assert.ok(!app.session.graph.has('n-label'));
  app.run('undo');
  assert.equal(encodeSvg(app.session.graph), complete);
});

test('box read-back validates installed composites and degrades without its provider', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  app.run('init');
  app.run('create box n 1 2 3 4 "x"');
  app.run('save memory.svg');
  const xml = app.saved;
  assert.match(xml, /data-kind="box"/);
  assert.equal(decodeSvg(xml, app.registry).graph.find('n').kind, 'box');
  const degraded = decodeSvg(xml).graph;
  assert.equal(degraded.find('n').kind, 'g');
  assert.equal(degraded.find('n').getAttribute('data-kind'), 'box');
  assert.ok(degraded.has('n-label'));
  assert.equal(
    decodeSvg('<svg><g id="ordinary" data-kind="rect"/></svg>').graph.find('ordinary').kind,
    'g',
  );
  const before = app.snapshot();
  for (const malformed of [
    xml.replace(/\s*<rect[^>]*\/>/, ''),
    xml.replace('id="n-label"', 'id="n-rect"'),
    xml.replace('<rect ', '<circle '),
  ])
    assert.throws(
      () => decodeSvg(malformed, app.registry),
      /composite|id already exists|unknown attribute/,
    );
  assert.deepEqual(app.snapshot(), before);
});

test('independent box provider only needs a substituted public primitive construction service', () => {
  const provider = new BoxProvider();
  const calls: string[] = [];
  class PrimitiveStub extends SvgShape {
    constructor(id: string, config: ShapeConfig) {
      super(id, config);
    }
  }
  const tree = provider.create('box', provider.parse(['1', '2', '3', '4', 'title']), {
    create(id, config) {
      calls.push(`${config.kind}:${id}`);
      return { shape: new PrimitiveStub(id, config), children: [] };
    },
  });
  assert.deepEqual(calls, ['rect:box-rect', 'text:box-label']);
  assert.equal(tree.shape.kind, 'box');
  assert.equal(tree.children[1]!.shape.getAttribute('text'), 'title');
});

class FailingHandler implements AttributeHandler {
  readonly name = 'failing-handler';
  constructor(private readonly invalid = false) {}
  handles(_target: ShapeView, attr: string): boolean {
    return attr === 'test';
  }
  prepare(
    target: ShapeView,
    _attr: string,
    _value: string,
    document: ModelView,
    changes: ChangeBuilder,
  ): void {
    assert.ok(Object.isFrozen(document));
    assert.ok(Object.isFrozen(target.attributes));
    changes.set('n-rect', [new StringAttr('fill', 'red')]);
    if (this.invalid) changes.set('n-label', [new NumberAttr('r', 9)]);
    else throw new Error('failed after first proposal');
  }
}

test('handler exceptions and invalid later proposals leave content, revisions, dirty and histories untouched', async () => {
  for (const invalid of [false, true]) {
    const app = runtime();
    await app.host.load(new BoxPlugin(), manifest('shape-box'));
    await app.host.load(new ModifiedStarPlugin(), manifest('modified-star'));
    app.run('init');
    app.run('create box n 1 2 3 4 "x"');
    app.run('set n fill blue');
    app.run('undo');
    app.registry.register('attributes', new FailingHandler(invalid));
    const before = app.snapshot();
    assert.throws(() => app.run('set n test anything'), /first proposal|unknown attribute/);
    assert.deepEqual(app.snapshot(), before);
    app.run('redo');
    assert.equal(app.session.graph.find('n-rect').getAttribute('fill'), 'blue');
  }
});

test('multiple matching handlers are rejected explicitly instead of overriding or falling back', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  app.registry.register('attributes', {
    name: 'second-fill',
    handles: (shape, attr) => shape.kind === 'box' && attr === 'fill',
    prepare: () => assert.fail('conflicting handler must not run'),
  });
  app.run('init');
  app.run('create box n 1 2 3 4 "x"');
  const before = app.snapshot();
  assert.throws(() => app.run('set n fill red'), /conflicting attribute handlers: fill/);
  assert.deepEqual(app.snapshot(), before);
});

test('multi-node set undo/redo failures remain atomic and retries preserve exact inverse data', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  let failRedo = false;
  app.registry.register('attributes', {
    name: 'multi',
    handles: (_shape, attr) => attr === 'multi',
    prepare(_target, _attr, _value, _document, changes) {
      changes.set('n-rect', [new StringAttr('fill', 'blue')]);
      if (failRedo) throw new Error('redo preparation failed');
      changes.set('n-label', [new StringAttr('text', 'new title')]);
    },
  });
  app.run('init');
  app.run('create box n 1 2 3 4 "old title"');
  const original = encodeSvg(app.session.graph);
  app.run('set n multi anything');
  const changed = app.snapshot();
  const label = app.session.graph.find('n-label');
  const prepare = label.prepareAttributes;
  label.prepareAttributes = () => {
    throw new Error('undo preparation failed');
  };
  assert.throws(() => app.run('undo'), /undo preparation failed/);
  assert.deepEqual(app.snapshot(), changed);
  label.prepareAttributes = prepare;
  app.run('undo');
  assert.equal(encodeSvg(app.session.graph), original);
  const undone = app.snapshot();
  failRedo = true;
  assert.throws(() => app.run('redo'), /redo preparation failed/);
  assert.deepEqual(app.snapshot(), undone);
  failRedo = false;
  app.run('redo');
  assert.equal(encodeSvg(app.session.graph), changed.xml);
  app.run('undo');
  assert.equal(encodeSvg(app.session.graph), original);
});

test('tree decorator contract failures do not alter content or history', async () => {
  const app = runtime();
  app.run('init');
  app.run('create rect r 1 2 3 4');
  const before = encodeSvg(app.session.graph),
    cursor = app.session.historyCursor;
  app.registry.register('decorators', { name: 'invalid', suffix: () => 'bad\nrow' });
  assert.throws(() => app.run('tree'), /invalid tree decoration: invalid/);
  assert.equal(encodeSvg(app.session.graph), before);
  assert.equal(app.session.historyCursor, cursor);
});

test('deeply nested dirty fingerprints grow with content without recursive JSON escaping', async () => {
  const app = runtime();
  await app.host.load(new ModifiedStarPlugin(), manifest('modified-star'));
  app.run('init');
  for (let depth = 0; depth < 40; depth++)
    app.run(`create g g${depth}${depth ? ` in g${depth - 1}` : ''}`);
  app.run('create text t 1 2 "title" in g39');
  const view = app.session.graph.view();
  assert.ok(view.content.length < 10000);
  app.run('save memory.svg');
  app.run('set t text changed');
  assert.match(app.run('tree')[0]!, /svg \(800x600\) \*/);
  app.run('undo');
  assert.doesNotMatch(app.run('tree')[0]!, /\*/);
});

test('dirty decorator handles save/edit/undo/redo, ancestors, new nodes, failed save and session replacement', async () => {
  const app = runtime();
  await app.host.load(new BoxPlugin(), manifest('shape-box'));
  await app.host.load(new ModifiedStarPlugin(), manifest('modified-star'));
  app.run('init');
  assert.doesNotMatch(app.run('tree')[0]!, /\*/);
  app.run('create box n 1 2 3 4 "x"');
  assert.match(app.run('tree')[0]!, /g#n \(box\) \*/);
  app.run('save memory.svg');
  assert.doesNotMatch(app.run('tree')[0]!, /\*/);
  assert.throws(() => app.run('undo'), /undo not allowed after io command/);
  app.run('set n label changed');
  assert.match(app.run('tree')[0]!, /svg \(800x600\) \*/);
  assert.match(app.run('tree')[0]!, /g#n \(box\) \*/);
  app.run('undo');
  assert.doesNotMatch(app.run('tree')[0]!, /\*/);
  app.run('redo');
  assert.match(app.run('tree')[0]!, /\*/);
  app.failSave = true;
  const before = app.snapshot();
  assert.throws(() => app.run('save memory.svg'), /cannot write/);
  assert.deepEqual(app.snapshot(), before);
  app.run('init');
  assert.doesNotMatch(app.run('tree')[0]!, /\*/);
});

test('activation rejects duplicate/mismatched/throwing plugins without contributions or observer side effects', async () => {
  const app = runtime();
  await app.host.load(new StatsPlugin(), manifest('stats'));
  let observed = 0;
  const failures: { plugin: Plugin; manifest: PluginManifest; error: RegExp }[] = [
    {
      plugin: {
        activate(ctx) {
          ctx.observe(() => observed++);
          ctx.registerDecorator({ name: 'partial', suffix: () => 'bad' });
          throw new Error('boom');
        },
      },
      manifest: { name: 'throws' },
      error: /failed to activate: throws \(boom\)/,
    },
    {
      plugin: {
        activate(ctx) {
          ctx.registerDecorator({ name: 'partial', suffix: () => 'bad' });
        },
      },
      manifest: { name: 'mismatch', contributes: { decorators: ['different'] } },
      error: /manifest mismatch: mismatch/,
    },
    {
      plugin: {
        activate(ctx) {
          ctx.registerDecorator({ name: 'partial', suffix: () => 'bad' });
          ctx.registerCommand(app.registry.command('stats'));
        },
      },
      manifest: { name: 'duplicate' },
      error: /duplicate registration: commands\/stats/,
    },
  ];
  for (const failure of failures) {
    assert.equal(await app.host.load(failure.plugin, failure.manifest), false);
    assert.match(app.errors.at(-1)!, failure.error);
    assert.equal(app.registry.has('decorators', 'partial'), false);
  }
  app.run('init');
  assert.equal(observed, 0);
  assert.deepEqual(app.run('stats'), ['(total 0, containers 0)']);
  await app.host.load(new DirPlugin(), manifest('dir'));
  assert.deepEqual(app.run('dir'), ['(empty directory)']);
});

test('manifest comparison uses all category/name sets, options pass unchanged, registration context closes', async () => {
  const app = runtime();
  const options = { fill: 'red' };
  let retained: PluginContext | undefined;
  const plugin: Plugin = {
    activate(ctx, received) {
      assert.equal(received, options);
      retained = ctx;
      ctx.registerDecorator({ name: 'b', suffix: () => '' });
      ctx.registerDecorator({ name: 'a', suffix: () => '' });
    },
  };
  assert.equal(
    await app.host.load(plugin, { name: 'ok', contributes: { decorators: ['a', 'b'] } }, options),
    true,
  );
  assert.deepEqual(
    app.registry.values('decorators').map((value) => value.name),
    ['b', 'a'],
  );
  assert.throws(
    () => retained!.registerDecorator({ name: 'late', suffix: () => '' }),
    /registration is closed/,
  );
  const duplicate: Plugin = {
    activate(ctx) {
      ctx.registerDecorator({ name: 'repeat', suffix: () => '' });
      ctx.registerDecorator({ name: 'repeat', suffix: () => '' });
    },
  };
  assert.equal(await app.host.load(duplicate, { name: 'duplicate' }), false);
  assert.equal(app.registry.has('decorators', 'repeat'), false);
});

test('observer errors are isolated from committed edits, and disposing removes subscriptions', async () => {
  const app = runtime();
  let calls = 0;
  await app.host.load(
    {
      activate(ctx) {
        ctx.observe(() => {
          calls++;
          throw new Error('observer');
        });
      },
    },
    { name: 'observer' },
  );
  app.run('init');
  app.run('create rect r 1 2 3 4');
  assert.equal(app.session.historyCursor, 1);
  assert.ok(calls >= 2);
  assert.match(app.errors.at(-1)!, /plugin observer failed/);
  app.host.dispose();
  const before = calls;
  app.run('set r fill red');
  assert.equal(calls, before);
});

test('config loader covers missing module/export, activation/evaluation failure, mismatch and continues loading', async () => {
  const directory = temp();
  const make = (name: string, code: string, contributes = {}) => {
    mkdirSync(join(directory, name));
    writeFileSync(
      join(directory, name, 'package.json'),
      JSON.stringify({ name, type: 'module', main: 'index.mjs', contributes }),
    );
    writeFileSync(join(directory, name, 'index.mjs'), code);
    return { module: `./${name}` };
  };
  const entries = [
    { module: './missing' },
    make('no-export', 'export const value = 1;'),
    make('throws', 'export default { activate() { throw new Error("activation boom"); } };'),
    make('dependency', 'import "./missing-dependency.mjs"; export default { activate() {} };'),
    make('mismatch', 'export default { activate() {} };', { commands: ['absent'] }),
    make(
      'works',
      'export default { activate(ctx) { ctx.registerDecorator({name:"loaded",suffix(){return "ok"}}); } };',
      { decorators: ['loaded'] },
    ),
    { module: './disabled-missing', enabled: false },
  ];
  const path = join(directory, 'plugins.config.json');
  writeFileSync(path, JSON.stringify({ plugins: entries }));
  const app = runtime();
  await new PluginLoader(app.host, (line) => app.errors.push(line)).loadConfig(path);
  assert.equal(app.errors.length, 5);
  assert.match(app.errors[0]!, /^error: plugin not found: .\/missing$/);
  assert.match(app.errors[1]!, /plugin has no default export/);
  assert.match(app.errors[2]!, /failed to activate: throws/);
  assert.match(app.errors[3]!, /failed to activate: dependency/);
  assert.match(app.errors[4]!, /manifest mismatch: mismatch/);
  assert.ok(app.registry.has('decorators', 'loaded'));
  writeFileSync(path, JSON.stringify({ plugins: [entries[5], { module: 'bad', enabled: 'yes' }] }));
  const invalid = runtime();
  await new PluginLoader(invalid.host, (line) => invalid.errors.push(line)).loadConfig(path);
  assert.deepEqual(invalid.errors, ['error: invalid plugin config']);
  assert.equal(invalid.registry.has('decorators', 'loaded'), false);
  writeFileSync(path, '{');
  await new PluginLoader(invalid.host, (line) => invalid.errors.push(line)).loadConfig(path);
  assert.equal(invalid.errors.at(-1), 'error: invalid plugin config');
});

async function transcript(lines: string[], options: Parameters<typeof main>[3]): Promise<string> {
  let output = '';
  const sink = new Writable({
    write(chunk, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  await main(Readable.from(lines.map((line) => line + '\n')), sink, undefined, options);
  return output;
}

test('code/config assembly produce identical transcripts, including dir against a fixed real directory', async () => {
  const directory = temp();
  mkdirSync(join(directory, 'docs'));
  writeFileSync(join(directory, '.hidden'), '');
  const lines = [
    'dir',
    'help',
    'init',
    'create g scene',
    'create box n 120 100 160 60 "开始" in scene',
    'set n fill #f5a623',
    'set n label "处理数据 v2"',
    'move scene 0 10',
    'stats',
    'tree',
    'undo',
    'redo',
    'dir',
  ];
  const a = await transcript(lines, { cwd: directory });
  const b = await transcript(lines, { cwd: directory, config: resolve('plugins.config.json') });
  assert.equal(a, b);
  assert.doesNotMatch(a, /error:/);
  assert.match(a, /rect: 1  text: 1  \(total 2, containers 2\)/);
});

test('optional plugins only import the documented public API; loader has no plugin name mapping', () => {
  for (const name of [
    'stats/StatsCommand',
    'stats/StatsPlugin',
    'dir/DirCommand',
    'dir/DirPlugin',
    'shape-box/BoxProvider',
    'shape-box/BoxShape',
    'shape-box/BoxConfig',
    'shape-box/BoxAttributes',
    'shape-box/BoxTypeLabel',
    'shape-box/BoxPlugin',
    'modified-star/ModifiedStar',
    'modified-star/ModifiedStarPlugin',
  ]) {
    const source = readFileSync(`plugins/${name}.ts`, 'utf8');
    for (const match of source.matchAll(/from ['"]([^'"]+)['"]/g))
      if (match[1]!.startsWith('..')) assert.equal(match[1], '../../src/Extension/index.js');
  }
  assert.doesNotMatch(
    readFileSync('src/Plugin/PluginLoader.ts', 'utf8'),
    /plugin-(?:stats|dir|shape-box)|plugins\/(?:stats|dir|shape-box)/,
  );
});
