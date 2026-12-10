const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { baseRegistry, createEditor } = require("../dist/src/host/assembly");
const { Tokenizer } = require("../dist/src/cli/Tokenizer");
const { SvgCodec } = require("../dist/src/io/SvgCodec");

function session() {
  const editor = createEditor(undefined, undefined, true);
  return line => editor.execute(Tokenizer.split(line));
}

function directory(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "svg-cli-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function repl(commands, cwd) {
  const result = spawnSync(process.execPath, [require.resolve("../dist/src/cli/main"), "--base"], {
    input: commands.join("\n") + "\n", encoding: "utf8", cwd,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  return result.stdout.replaceAll("\r", "").split("svg> ").slice(1, -1).map(s => s.trimEnd());
}

const spec = fs.readFileSync(path.join(__dirname, "../doc/phase_cli_1.md"), "utf8").replaceAll("\r", "");
const transcripts = [...spec.matchAll(/\x60{3}text\n\$ npm run cli\n([\s\S]*?)\n\x60{3}/g)];
for (const [index, title] of ["typical session", "two-node flowchart"].entries()) {
  test("REPL replays the specification's " + title, t => {
    const dir = directory(t);
    const external = spec.match(/<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="400" height="300"[\s\S]*?<\/svg>/)[0];
    fs.writeFileSync(path.join(dir, "other.svg"), external);
    const steps = [...transcripts[index][1].matchAll(/^svg> (.+)\n([\s\S]*?)(?=^svg> |^# |(?![\s\S]))/gm)];
    const output = repl(steps.map(step => step[1]), dir);
    assert.equal(output.length, steps.length);
    const normalize = value => value.trimEnd().replace(/ {2,}/g, " ").replace(/(line#arrow1 [^\n]*) stroke=black/g, "$1");
    steps.forEach(([_, command, expected], i) => assert.equal(normalize(output[i]), normalize(expected), command));
    const saved = fs.readFileSync(path.join(dir, index ? "flowchart.svg" : "demo.svg"), "utf8");
    const { drawing, warnings } = new SvgCodec(baseRegistry()).decode(saved);
    assert.equal(drawing.count, index ? 8 : 5);
    assert.deepEqual(warnings, []);
  });
}

test("prompt handles comments, empty quoted arguments and a recoverable one-line error", t => {
  assert.deepEqual(repl([" # comment", "", "show a", "init", 'create text t 1 2 ""',
    'set t text "unfinished', "show t"], directory(t)), ["", "",
    "error: no document. use 'init' or 'read' first", "canvas 800x600 created", "text#t created",
    "error: unterminated double quote", 'text#t  parent=svg\n  x=1 y=2\n  text=""']);
});

test("all shape geometries move and scale through nested groups; styles stay intact", () => {
  const run = session();
  run("init");
  run("create g a");
  run("create g b in a");
  const cases = [
    ["rect r -1.5 2 3 4 red", "x=1 y=2 width=6 height=8"],
    ["circle c -1.5 2 3", "cx=1 cy=2 r=6"],
    ["ellipse e -1.5 2 3 4", "cx=1 cy=2 rx=6 ry=8"],
    ["line l -1.5 2 3 4 black", "x1=1 y1=2 x2=10 y2=6"],
    ['text t -1.5 2 "in"', "x=1 y=2"],
  ];
  for (const [args] of cases) run("create " + args + " in b");
  run("set a stroke-width 2");
  const original = run("tree");
  run("move a 2 -1");
  run("scale a 2");
  for (const [args, expected] of cases) assert.ok(run("show " + args.split(" ")[1]).includes(expected));
  assert.ok(run("show a").includes("stroke-width=2"));
  assert.ok(run("show t").includes('text="in"'));
  run("undo");
  run("undo");
  assert.equal(run("tree"), original);
});

test("cross-parent group, ungroup, addto and sibling order are atomic edits", () => {
  const run = session();
  for (const cmd of ["init", "create g root", "create g a in root", "create g b in root",
    "create g x in a", "create g y in a", "create g z in b"]) run(cmd);
  const original = run("tree");
  run("group combined z y x");
  assert.equal(run("tree combined"), "g#combined\n├── g#x\n├── g#y\n└── g#z");
  run("undo");
  assert.equal(run("tree"), original);
  run("redo");
  run("ungroup combined");
  assert.equal(run("tree root"), "g#root\n├── g#x\n├── g#y\n├── g#z\n├── g#a\n└── g#b");
  for (const cmd of ["addto a x", "addto a y", "back y"]) run(cmd);
  assert.equal(run("tree a"), "g#a\n├── g#y\n└── g#x");
  run("front y");
  assert.equal(run("tree a"), "g#a\n├── g#x\n└── g#y");
  run("delete a");
  assert.throws(() => run("show x"), /no such shape: x/);
  run("undo");
  assert.equal(run("tree a"), "g#a\n├── g#x\n└── g#y");
});

test("validation failures preserve the document, history and redo branch", () => {
  const run = session();
  ["init", "create g A", "create rect a 1 2 3 4 in A", "move A 1 2", "undo"].forEach(run);
  const previous = run("tree");
  for (const [cmd, message] of [
    ["create box n", "unknown shape type: box (is the plugin loaded?)"],
    ["create g a", "id already exists: a"], ["delete x", "no such shape: x"],
    ["create g n in x", "no such container: x"], ["create g n in a", "not a container: a"],
    ["scale a 0", "scale factor must be positive"], ["set a text oops", "unknown attribute: text"],
    ["ungroup A", "cannot ungroup top-level container: A"],
    ["group bad a A", "cannot group a container into its own descendant: A"],
    ["addto A A", "cannot move a container into its own descendant: A"],
    ["canvas 100 -2", "canvas height must be positive"], ["group bad A A", "duplicate group member"],
  ]) {
    assert.throws(() => run(cmd), { message });
    assert.equal(run("tree"), previous);
  }
  assert.equal(run("canvas"), "canvas 800x600");
  run("help");
  run("redo");
  run("undo");
  run("set a fill blue");
  assert.throws(() => run("redo"), /nothing to redo/);
  run("canvas 100 50");
  assert.throws(() => run("redo"), /undo not allowed after io command/);
  run("set a width 0");
  run("undo");
  assert.throws(() => run("undo"), /nothing to undo/);
});

test("overflow midway through a recursive edit rolls back every child", () => {
  const run = session();
  ["init", "create g a", "create circle c 3 2 1 in a", "create circle h 1e308 2 1 in a"].forEach(run);
  const original = run("tree");
  assert.throws(() => run("scale a 2"), /invalid number/);
  assert.equal(run("tree"), original);
  run("undo");
  assert.throws(() => run("show h"), /no such shape/);
});

test("SVG reserves explicit IDs before assigning names and round-trips external attributes and text", () => {
  const codec = new SvgCodec(baseRegistry());
  const xml = '<s:svg xmlns:s="http://www.w3.org/2000/svg" width="32px" height="24" viewBox="-1 -2 32 24">' +
    '<s:g transform="translate(2,1)" fill="red"><s:rect/><s:rect id="rect1" width="3px"/>' +
    '<s:text x="1" font-size="12">  &amp; 文 <![CDATA[<x>]]>&#13;\n</s:text></s:g></s:svg>';
  const { drawing, warnings } = codec.decode(xml);
  assert.deepEqual(warnings, ["warning: assigned id g1 to unnamed <g>", "warning: assigned id rect2 to unnamed <rect>",
    "warning: assigned id text1 to unnamed <text>"]);
  assert.equal(drawing.locate("text1").shape.content, "  & 文 <x>\r\n");
  assert.equal(drawing.attributes.get("viewBox"), "-1 -2 32 24");
  const encoded = codec.encode(drawing);
  assert.equal(codec.encode(codec.decode(encoded).drawing), encoded);
  assert.doesNotMatch(encoded, /stroke=/);
  for (const bad of ["<svg><g></svg>", "<svg><rect id='x'/><g id='x'/></svg>", "<html/>",
    "<svg><circle><rect/></circle></svg>", "<svg><foreign/></svg>"]) assert.throws(() => codec.decode(bad));
});

test("failed IO retains the save path, redo history and existing file", t => {
  const dir = directory(t);
  const filename = path.join(dir, "my drawing.svg");
  const corrupt = path.join(dir, "broken.svg");
  fs.writeFileSync(corrupt, "<svg><rect/></oops>");
  const run = session();
  run("init 123 456");
  run('create text t 3 4 "A & <B>"');
  run('save "' + filename + '"');
  run('read "' + filename + '"');
  run('set t text "second"');
  run("undo");
  assert.throws(() => run('read "' + corrupt + '"'));
  assert.throws(() => run('read "' + filename + 'none"'), /cannot read file/);
  assert.throws(() => run('save "' + dir + '"'), /cannot write file/);
  assert.match(fs.readFileSync(filename, "utf8"), /A &amp; &lt;B&gt;/);
  run("redo");
  run("save");
  assert.match(fs.readFileSync(filename, "utf8"), />second<\/text>/);
  assert.throws(() => run("undo"), /undo not allowed after io command/);
  const copy = path.join(dir, "copy.svg");
  run('save "' + copy + '"');
  run('set t text "third"');
  run("save");
  assert.match(fs.readFileSync(filename, "utf8"), />third<\/text>/);
  assert.match(fs.readFileSync(copy, "utf8"), />second<\/text>/);
  run("init");
  assert.throws(() => run("save"), /no file path/);
});

test("set validates each type's geometry and inherited paint can be undone", () => {
  const run = session();
  run("init");
  for (const [args, keys] of [
    ["rect r 0 0 1 1", ["x", "y", "width", "height"]],
    ["circle c 0 0 1", ["cx", "cy", "r"]],
    ["ellipse e 0 0 1 1", ["cx", "cy", "rx", "ry"]],
    ["line l 0 0 1 1", ["x1", "y1", "x2", "y2"]],
    ['text t 0 0 ""', ["x", "y"]], ["g g", []],
  ]) {
    run("create " + args);
    const id = args.split(" ")[1];
    for (const key of keys) {
      run("set " + id + " " + key + " 2.5");
      assert.ok(run("show " + id).includes(key + "=2.5"));
    }
    for (const [key, value] of [["fill", "red"], ["stroke", "blue"], ["stroke-width", ".5"]]) {
      const before = run("show " + id);
      run("set " + id + " " + key + " " + value);
      run("undo");
      assert.equal(run("show " + id), before);
    }
    assert.throws(() => run("set " + id + " id new"), /unknown attribute: id/);
  }
});
