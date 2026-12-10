const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createEditor, baseRegistry } = require("../dist/src/host/assembly");
const { Tokenizer } = require("../dist/src/cli/Tokenizer");
const { Editor } = require("../dist/src/commands/Editor");
const { SvgCodec } = require("../dist/src/io/SvgCodec");

const runner = editor => line => editor.execute(Tokenizer.split(line));

test("box import, downgrade, protected children, collision checks and undo/redo", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "svg-box-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "boxes.svg");
  const run = runner(createEditor());
  run("init");
  run("create g parent");
  run('create box n 0 0 100 60 "first" in parent');
  run('create box m 4 5 100 60 "nested" in n');
  assert.equal(run("stats"), "rect: 2  text: 2  (total 4, containers 3)");
  run('save "' + file + '"');
  const clean = run("tree");
  assert.match(clean, /g#n \(box\)\n/);
  assert.doesNotMatch(clean, /\*/);
  const xml = fs.readFileSync(file, "utf8");
  assert.match(xml, /<g id="n" data-kind="box">/);
  const plain = new SvgCodec(baseRegistry()).decode(xml).drawing;
  assert.equal(plain.locate("n").shape.kind, "g");
  assert.equal(plain.locate("m-label").shape.content, "nested");
  run('read "' + file + '"');
  assert.equal(run("tree"), clean);
  for (const [cmd, child, matcher] of [["set n fill red", "n-rect", /fill=red/], ['set n label "edited"', "n-label", /text="edited"/]]) {
    run(cmd);
    assert.match(run("show " + child), matcher);
    assert.match(run("tree n"), /^g#n \(box\) \*/);
    run("undo");
    assert.equal(run("tree"), clean);
    run("redo");
    assert.match(run("show " + child), matcher);
    run("undo");
  }
  for (const cmd of ["delete n-rect", "addto parent n-label", "group x n-label", "ungroup n"]) {
    assert.throws(() => run(cmd), /invalid box n|cannot ungroup composite shape: n/);
    assert.equal(run("tree"), clean);
  }
  for (const invalid of [
    xml.replace('id="n-rect"', 'id="other"'),
    xml.replace('<rect id="n-rect"', '<g id="n-rect"'),
    xml.replace('id="n-label"', 'id="n-rect"'),
  ]) {
    fs.writeFileSync(file, invalid);
    assert.throws(() => run('read "' + file + '"'), /invalid box n|id already exists/);
    assert.equal(run("tree"), clean);
  }
  run("redo");
  assert.match(run("show n-label"), /edited/);
  for (const id of ["a-label", "b-rect"]) run("create g " + id);
  const before = run("tree");
  for (const id of ["a", "b"]) {
    assert.throws(() => run("create box " + id + ' 2 2 2 2 "x"'), /id already exists/);
    assert.equal(run("tree"), before);
  }
});

test("set handler conflicts and partial failures preserve document and both history stacks", () => {
  const registry = baseRegistry();
  const handlers = [
    { name: "compound", handles: (_, key) => key === "compound", apply(shape, key, value) {
      shape.set("fill", value);
      shape.set("stroke", value);
      return { done: "both changed", undone: "both restored" };
    } },
    ...["first", "second"].map(name => ({ name, handles: (_, key) => key === "ambiguous", apply() { assert.fail("ambiguous handler called"); } })),
    { name: "throw", handles: (_, key) => key === "fill", apply(shape) {
      shape.set("stroke", "partial");
      throw new Error("injected failure");
    } },
  ];
  registry.install({ name: "handlers", contributes: { attributes: handlers.map(h => h.name) } },
    { activate(ctx) { handlers.forEach(h => ctx.register("attributes", h)); } });
  const run = runner(new Editor(registry));
  run("init");
  run("create rect r 0 0 1 1");
  const before = run("show r");
  run("set r compound blue");
  const after = run("show r");
  assert.match(after, /fill=blue stroke=blue/);
  run("undo");
  for (const [command, error] of [["set r fill red", /injected failure/], ["set r ambiguous value", /ambiguous attribute handlers/]]) {
    assert.throws(() => run(command), error);
    assert.equal(run("show r"), before);
  }
  run("redo");
  assert.equal(run("show r"), after);
  run("undo");
  run("undo");
  assert.equal(run("tree"), "svg (800x600)");
});
