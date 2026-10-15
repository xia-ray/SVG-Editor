import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { Session } from '../src/application/Session.js';
import { EditAction } from '../src/application/EditAction.js';
import { Cli } from '../src/cli/Cli.js';
import { CommandParser } from '../src/cli/CommandParser.js';
import { SvgCodec } from '../src/persistence/SvgCodec.js';
import { Rect } from '../src/domain/Rect.js';
import { Readable, Writable } from 'node:stream';

class Harness {
  readonly session = new Session();
  readonly parser = new CommandParser();
  run(line: string): string[] { const action = this.parser.parse(line); return action ? this.session.Execute(action) : []; }
  setup(...lines: string[]): void { lines.forEach(line => this.run(line)); }
  svg(): string { return new SvgCodec().encode(this.session.document); }
  unchangedOnFailure(line: string, message?: RegExp): void {
    const before = this.svg(); const cursor = this.session.historyCursor; const length = this.session.historyLength; const blocked = this.session.historyBlocked; const path = this.session.filePath;
    assert.throws(() => this.run(line), message);
    assert.equal(this.svg(), before); assert.equal(this.session.historyCursor, cursor); assert.equal(this.session.historyLength, length); assert.equal(this.session.historyBlocked, blocked); assert.equal(this.session.filePath, path);
  }
  reversible(line: string): void {
    const before = this.svg(); this.run(line); const after = this.svg(); this.run('undo'); assert.equal(this.svg(), before);
    this.run('redo'); assert.equal(this.svg(), after); this.run('undo'); assert.equal(this.svg(), before);
  }
}

const temp = mkdtempSync(join(tmpdir(), 'pj1-editor-test-'));
test.after(() => {
  const target = resolve(temp);
  assert.ok(target.startsWith(resolve(tmpdir()) + sep) && target.split(sep).at(-1)!.startsWith('pj1-editor-test-'));
  rmSync(target, { recursive: true, force: true });
});

test('defaults, comments, help before init, quoted tokens, colors, empty text', () => {
  const h = new Harness(); assert.deepEqual(h.run('# comment'), []); assert.deepEqual(h.run('   '), []);
  assert.ok(h.run('help').some(line => line.startsWith('create ellipse')));
  assert.throws(() => h.run('tree'), /no document/);
  h.setup('init', 'create rect R 0.5 -2 10 20 #aabbcc', 'create text t 0 1 "in"', 'create text empty 0 0 ""');
  assert.equal(h.session.document.width, 800); assert.equal(h.session.document.height, 600);
  assert.equal(h.session.document.find('R').getAttribute('fill'), '#aabbcc');
  assert.equal(h.session.document.find('t').getAttribute('text'), 'in');
  assert.equal(h.session.document.find('empty').getAttribute('text'), '');
  h.run('set t text "say \\"hello\\""'.replaceAll('\\\\', '\\'));
  assert.equal(h.session.document.find('t').getAttribute('text'), 'say "hello"');
  h.unchangedOnFailure('set t text "unterminated', /unterminated/);
  h.unchangedOnFailure('canvas 100', /usage/);
  h.unchangedOnFailure('create rect bad 1x 0 1 1', /invalid/);
  h.unchangedOnFailure('create box b 0 0 1 1 "title"', /unknown shape type/);
  h.unchangedOnFailure('show r', /no such shape/);
});

test('all six types, nested creation, geometry scaling and whitelisted attributes', () => {
  const h = new Harness(); h.setup('init 400 300', 'create g g', 'create g nested in g',
    'create rect r 1 2 3 4 in nested', 'create circle c 2 3 4 red in g', 'create ellipse e 3 4 5 6 in g',
    'create line l 1 2 3 4 black in g', 'create text t 3 4 "hello world" in g');
  h.reversible('move g 1.25 -0.5'); h.reversible('scale g 2');
  h.run('scale g 2');
  assert.equal(h.session.document.find('r').getAttribute('x'), '2'); assert.equal(h.session.document.find('r').getAttribute('width'), '6');
  assert.equal(h.session.document.find('c').getAttribute('r'), '8'); assert.equal(h.session.document.find('e').getAttribute('ry'), '12');
  assert.equal(h.session.document.find('l').getAttribute('x2'), '6'); assert.equal(h.session.document.find('t').getAttribute('y'), '8');
  h.reversible('set g fill blue'); h.reversible('set r stroke-width 2.5'); h.reversible('set r width 12'); h.reversible('set t text "different text"');
  for (const line of ['set r r 2', 'set t width 2', 'set g x 4', 'set r id other']) h.unchangedOnFailure(line, /unknown attribute/);
  for (const line of ['scale g 0', 'scale g -2', 'scale g NaN', 'move g Infinity 0', 'set r width -2', 'set r stroke-width -1']) h.unchangedOnFailure(line);
  assert.match(h.run('tree g')[0]!, /g#nested/); assert.match(h.run('show t')[0]!, /parent=g#g/);
});

test('group overflow is rejected before mutating any descendant', () => {
  const h = new Harness(); h.setup('init', 'create g g', 'create rect small 1 2 3 4 in g', 'create rect large 1e308 0 1 1 in g');
  h.unchangedOnFailure('scale g 10', /invalid x/); h.unchangedOnFailure('move g 1e308 0', /invalid x/);
});

test('all structural edits restore exact sibling ordering and subtrees', () => {
  const h = new Harness(); h.setup('init', 'create g scene', 'create g left in scene', 'create g right in scene',
    'create rect a 0 0 1 1 in left', 'create rect b 1 0 1 1 in left', 'create rect c 2 0 1 1 in left',
    'create circle d 0 0 1 in right', 'create circle e 1 1 1 in right');
  h.reversible('group same c a'); h.reversible('group mixed e a');
  h.reversible('addto right b'); h.reversible('addto left a'); h.reversible('front a'); h.reversible('back c');
  h.reversible('delete left'); h.reversible('ungroup left');
  h.reversible('create ellipse new 1 2 3 4 in right');
  h.run('group ordered c a'); assert.deepEqual(h.session.document.find('ordered').childIds, ['a', 'c']);
  assert.deepEqual(h.session.document.children('left'), ['ordered', 'b']);
  h.run('undo'); h.run('group mixed e a'); assert.equal(h.session.document.find('mixed').parentId, null);
  assert.deepEqual(h.session.document.find('mixed').childIds, ['a', 'e']);
});

test('ungroup preserves imported container attributes through undo', () => {
  const path = join(temp, 'styled.svg'); writeFileSync(path, '<svg><g id="outer"><g id="inner" fill="red"><rect id="r" width="2" height="3"/></g></g></svg>');
  const h = new Harness(); h.run(`read "${path}"`); h.reversible('ungroup inner');
});

test('invalid structural commands do not alter state or history', () => {
  const h = new Harness(); h.setup('init', 'create g top', 'create g nested in top', 'create rect r 0 0 1 1 in nested');
  for (const [line, error] of [
    ['group bad top r', /cannot group a container into its own descendant: top/],
    ['group bad r missing', /no such shape/], ['group bad r r', /duplicate/],
    ['group r nested', /id already exists/], ['addto nested top', /descendant/], ['addto top top', /descendant/],
    ['ungroup top', /cannot ungroup top-level/], ['ungroup r', /not a container/],
    ['create rect other 0 0 1 1 in missing', /no such container/], ['create g other in r', /not a container/],
    ['create g r', /id already exists/], ['delete missing', /no such shape/],
  ] as const) h.unchangedOnFailure(line, error);
});

test('cursor preserves redo across queries and failures, discards it after new edit', () => {
  const h = new Harness(); h.setup('init', 'create rect r 1 2 3 4', 'move r 10 0', 'undo');
  const cursor = h.session.historyCursor;
  h.setup('tree', 'show r', 'help', 'canvas'); assert.equal(h.session.historyCursor, cursor);
  h.unchangedOnFailure('set r nope 2', /unknown attribute/); h.run('redo'); assert.equal(h.session.document.find('r').getAttribute('x'), '11');
  h.setup('undo', 'set r fill red'); assert.throws(() => h.run('redo'), /nothing to redo/);
  h.setup('undo', 'undo'); assert.throws(() => h.run('undo'), /nothing to undo/);
});

test('Session redo invokes Execute and undo invokes Revert without replacing the document', () => {
  class ProbeAction extends EditAction {
    executed = 0; reverted = 0;
    Execute(): string[] { this.executed++; return []; }
    Revert(): string[] { this.reverted++; return []; }
  }
  const h = new Harness(); h.setup('init', 'create rect r 0 0 1 1');
  const document = h.session.document; const shape = document.find('r'); const action = new ProbeAction();
  h.session.Execute(action); h.run('undo'); h.run('redo');
  assert.equal(action.executed, 2); assert.equal(action.reverted, 1);
  h.setup('move r 2 3', 'undo', 'redo'); assert.equal(h.session.document, document); assert.equal(document.find('r'), shape);
});

test('geometry and set undo restore exact original values, including absent styles', () => {
  const h = new Harness(); h.setup('init', 'create rect r 0.1 0.2 0.3 0.4');
  for (let i = 0; i < 10; i++) { h.reversible('move r 1e100 1e100'); h.reversible('scale r 0.3'); }
  h.reversible('set r fill red'); assert.equal(h.session.document.find('r').getAttribute('fill'), undefined);
  assert.doesNotMatch(h.svg(), /fill=/);
});

test('document commands establish barriers; save retains document and remembers its path', () => {
  const h = new Harness(); h.run('init'); assert.throws(() => h.run('undo'), /undo not allowed after io command/);
  h.unchangedOnFailure('create rect r 0 0 -1 1'); assert.equal(h.session.historyBlocked, true);
  h.run('create rect r 0 0 1 1'); const document = h.session.document; const path = join(temp, 'saved.svg');
  h.run(`save "${path}"`); assert.equal(h.session.document, document); assert.equal(h.session.filePath, path); assert.equal(h.session.historyLength, 0);
  assert.throws(() => h.run('redo'), /undo not allowed after io command/);
  h.setup('move r 1 1', 'undo'); assert.throws(() => h.run('undo'), /nothing to undo/);
  h.run('save'); assert.match(readFileSync(path, 'utf8'), /id="r"/);
  h.setup('move r 1 0', 'canvas 100 200'); assert.throws(() => h.run('undo'), /undo not allowed/);
  h.run('init 320'); assert.equal(h.session.document.width, 320); assert.equal(h.session.document.height, 600); assert.equal(h.session.filePath, undefined);
});

test('failed read/save/init/resize preserve active document, path and redo', () => {
  const h = new Harness(); h.setup('init', 'create rect r 0 0 1 1', 'move r 1 0', 'undo');
  h.unchangedOnFailure('init -1 2'); h.unchangedOnFailure('canvas 20 -1'); h.unchangedOnFailure('save', /no file path/);
  h.unchangedOnFailure(`read "${join(temp, 'absent.svg')}"`, /cannot read file/);
  h.unchangedOnFailure(`save "${join(temp, 'absent', 'out.svg')}"`, /cannot write file/);
  const bad = join(temp, 'bad.svg'); writeFileSync(bad, '<svg><rect id="new"/><g></svg>');
  h.unchangedOnFailure(`read "${bad}"`); h.run('redo'); assert.equal(h.session.document.find('r').getAttribute('x'), '1');
});

test('SVG round trip supports nested shapes, multiline XML, escaping, unicode and unset styles', () => {
  const h = new Harness(); h.setup('init 400 300', 'create g scene', 'create rect r 1 2 3 4 in scene', 'create circle c 3 4 5 red in scene',
    'create ellipse e 3 4 5 6', 'create line l 1 2 3 4 black', 'create text t 10 20 "A & B <tag> \\"??\\""'.replaceAll('\\\\', '\\'));
  const codec = new SvgCodec(); const xml = h.svg(); const imported = codec.decode(xml);
  assert.equal(codec.encode(imported.document), xml); assert.equal(imported.document.find('r').getAttribute('fill'), undefined);
  assert.deepEqual(imported.warnings, []); assert.match(xml, /&amp;/); assert.match(xml, /&lt;tag&gt;/);
  assert.equal(imported.document.find('t').getAttribute('text'), 'A & B <tag> "??"');
});

test('import allocates collision-free IDs, warns, and detects duplicates before replacing state', () => {
  const codec = new SvgCodec(); const result = codec.decode('<svg><rect/><g><rect id="rect1"/><text>hello</text></g></svg>');
  assert.equal(result.document.find('rect2').tag, 'rect'); assert.ok(result.document.has('rect1'));
  assert.deepEqual(result.warnings, ['warning: assigned id rect2 to unnamed <rect>', 'warning: assigned id g1 to unnamed <g>', 'warning: assigned id text1 to unnamed <text>']);
  assert.throws(() => codec.decode('<svg><rect id="x"/><circle id="x"/></svg>'), /id already exists: x/);
  assert.throws(() => codec.decode('<svg><path id="p"/></svg>'), /unknown shape type: path/);
  assert.throws(() => codec.decode('<svg><text id="t"><tspan>nested</tspan></text></svg>'), /unsupported child elements/);
  assert.throws(() => codec.decode('<!DOCTYPE svg><svg/>'), /document types/);
  assert.throws(() => codec.decode('<svg><rect width="NaN"/></svg>'), /invalid width/);
});

test('import preserves transforms, root viewBox and extra SVG attributes', () => {
  const codec = new SvgCodec(); const xml = '<svg xmlns="http://www.w3.org/2000/svg" width="400px" height="200" viewBox="10 20 400 200"><g id="g" transform="translate(20,30)"><text id="t" x="10" y="20" font-size="16" text-anchor="middle">hello</text></g></svg>';
  const result = codec.decode(xml); const saved = codec.encode(result.document);
  assert.match(saved, /transform="translate\(20,30\)"/); assert.match(saved, /viewBox="10 20 400 200"/); assert.match(saved, /font-size="16"/);
  assert.equal(codec.encode(codec.decode(saved).document), saved);
});

test('CLI catches errors into a single line and remains usable', () => {
  const cli = new Cli(); assert.match(cli.executeLine('tree')[0]!, /^error: no document/);
  cli.executeLine('init'); assert.match(cli.executeLine('wat')[0]!, /^error: unknown command/);
  assert.match(cli.executeLine('create circle c 1 2 3')[0]!, /created/);
  assert.match(cli.executeLine('tree')[0]!, /circle#c/);
});

test('shape constructor owns its geometry instead of retaining a mutable input object', () => {
  const input = { x: 1, y: 2, width: 3, height: 4 }; const rect = new Rect('r', input); input.x = 100;
  assert.equal(rect.getAttribute('x'), '1'); const values = rect.geometryValues(); values.x = 200; assert.equal(rect.getAttribute('x'), '1');
});


test('long edit sequence can undo to empty and redo to the exact final tree', () => {
  const h = new Harness(); h.run('init'); const initial = h.svg();
  const commands = ['create g scene', 'create g one in scene', 'create g two in scene',
    'create rect a 1 2 3 4 in one', 'create circle b 3 4 5 in one', 'create text c 1 2 "text" in two',
    'group pair b a', 'move scene 2.5 -7', 'scale pair 0.3', 'set pair stroke black', 'addto two pair',
    'front c', 'back pair', 'ungroup pair', 'delete two', 'create g two in scene', 'delete one'];
  const verify = (): void => {
    const document = h.session.document; const seen = new Set<string>();
    const visit = (parent: string | null): void => {
      for (const id of document.children(parent)) {
        assert.equal(seen.has(id), false); seen.add(id); const shape = document.find(id); assert.equal(shape.parentId, parent);
        if (shape.childIds.length) visit(id);
      }
    };
    visit(null); assert.equal(seen.size, document.size);
  };
  for (const command of commands) { h.run(command); verify(); }
  const final = h.svg();
  for (const _ of commands) { h.run('undo'); verify(); }
  assert.equal(h.svg(), initial);
  for (const _ of commands) { h.run('redo'); verify(); }
  assert.equal(h.svg(), final);
});

test('streaming CLI replays the required flowchart with Unicode and survives errors', async () => {
  const session = new Session(); const cli = new Cli(session); let output = '';
  const sink = new Writable({ write(chunk, _encoding, callback) { output += chunk.toString(); callback(); } });
  const fixture = readFileSync(new URL('../examples/flowchart.txt', import.meta.url), 'utf8');
  await cli.run(Readable.from([fixture + '\nunknown-command\nshow process-label\n']), sink);
  assert.equal(session.document.size, 8); assert.equal(session.document.find('process').getAttribute('y'), '100');
  assert.equal(session.document.find('start-label').getAttribute('text'), '\u5f00\u59cb');
  assert.equal(session.document.find('process-label').getAttribute('text'), '\u5904\u7406\u6570\u636e v2');
  assert.match(output, /svg> /); assert.match(output, /error: unknown command/); assert.match(output, /parent=g#node2/);
  const codec = new SvgCodec(); const roundTrip = codec.decode(codec.encode(session.document));
  assert.equal(roundTrip.document.find('start-label').getAttribute('text'), '\u5f00\u59cb');
});

test('source imports obey the documented architectural boundaries', () => {
  const root = resolve('src');
  const allowed: Record<string, string[]> = { cli: ['cli', 'application'], application: ['application', 'domain', 'persistence'], persistence: ['persistence', 'domain'], domain: ['domain'] };
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name);
      if (entry.isDirectory()) { visit(file); continue; }
      if (!entry.name.endsWith('.ts')) continue;
      const layer = file.slice(root.length + 1).split(sep)[0]!;
      if (!allowed[layer]) continue;
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/from ['"]([^'"]+)['"]/g)) {
        const dependency = match[1]!;
        if (dependency.startsWith('.')) {
          const target = resolve(directory, dependency).slice(root.length + 1).split(sep)[0]!;
          assert.ok(allowed[layer]!.includes(target), `${file} imports forbidden layer ${target}`);
        } else if (layer === 'domain' || layer === 'application') assert.fail(`${file} imports external dependency ${dependency}`);
      }
    }
  };
  visit(root);
});
