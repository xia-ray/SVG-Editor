const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Dir } = require("../dist/plugins/dir/Dir");
const { Stats } = require("../dist/plugins/stats/Stats");
const { NodeDirectory } = require("../dist/plugins/dir/NodeDirectory");
const { baseRegistry, createEditor } = require("../dist/src/host/assembly");
const { Editor } = require("../dist/src/commands/Editor");
const { PluginLoader } = require("../dist/src/host/PluginLoader");
const { Group, Rect, Text, Drawing } = require("../dist/src/api");

test("stats counts depth-first in first-seen order and excludes the root", () => {
  const ctx = { document: new Drawing() };
  const command = new Stats();
  assert.equal(command.run(ctx), "(total 0, containers 0)");
  const g = new Group("g"), nested = new Group("nested");
  g.insert(nested);
  nested.insert(new Text("x"));
  ctx.document.add(g);
  ctx.document.add(new Rect("r"));
  ctx.document.add(new Text("y"));
  assert.equal(command.run(ctx), "text: 2  rect: 1  (total 3, containers 2)");
});

test("directory adapter handles empty, sorted, hidden and failing listings without affecting history", t => {
  const source = { cwd: () => "/fixed", entries: () => [] };
  const cmd = new Dir(source);
  assert.equal(cmd.run(), "(empty directory)");
  source.entries = () => [
    { name: "z", directory: true }, { name: ".file", directory: false }, { name: "b", directory: false },
    { name: "a", directory: true }, { name: ".", directory: true }, { name: "..", directory: true },
  ];
  const expected = "[DIR]  a\n[DIR]  z\n[FILE]  .file\n[FILE]  b";
  assert.equal(cmd.run(), expected);
  assert.equal(cmd.run(), expected);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "svg-dir-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of ["z", "a"]) fs.mkdirSync(path.join(dir, name));
  for (const name of ["b", ".file"]) fs.writeFileSync(path.join(dir, name), "");
  const adapter = new NodeDirectory();
  assert.equal(adapter.cwd(), process.cwd());
  assert.equal(new Dir({ cwd: () => dir, entries: p => adapter.entries(p) }).run(), expected);

  const registry = baseRegistry();
  registry.install({ name: "dir", contributes: { commands: ["dir"] } }, { activate: ctx => ctx.register("commands", cmd) });
  const editor = new Editor(registry);
  const run = line => editor.execute(line.split(" "));
  assert.equal(run("dir"), expected);
  run("init");
  run("create g a");
  run("move a 1 1");
  run("undo");
  const before = run("tree");
  assert.equal(run("dir"), expected);
  source.entries = () => { throw new Error("denied"); };
  assert.throws(() => run("dir"), { message: "cannot read directory: /fixed" });
  assert.equal(run("tree"), before);
  run("redo");
  run("undo");
  run("undo");
  assert.equal(run("tree"), "svg (800x600)");
});

test("commands register independently; disabled commands disappear from help", () => {
  const editor = createEditor(undefined, undefined, true);
  for (const name of ["dir", "stats"]) {
    assert.throws(() => editor.execute([name]), { message: "unknown command: " + name });
    assert.ok(!editor.help.split("\n").includes(name));
  }
  const configured = createEditor(path.resolve("plugins.config.json"));
  for (const name of ["dir", "stats"]) {
    assert.ok(configured.help.split("\n").includes(name));
    assert.throws(() => configured.execute([name, "extra"]), { message: "usage: " + name });
  }
});

test("config loader isolates failed plugins, compares manifests, and processes later packages with options", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "svg-loader-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  function pkg(name, contributes, body) {
    const folder = path.join(dir, name);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "package.json"), JSON.stringify({ name: path.basename(name), contributes }));
    fs.writeFileSync(path.join(folder, "index.js"), body);
  }
  const register = name => 'ctx.register("commands", { name: "' + name + '", syntax: "' + name + '", min: 0, max: 0, run: () => opt });';
  const plugin = body => "exports.default = { activate(ctx, opt) { " + body + " } };";
  pkg("missing-default", {}, "exports.foo = 1");
  pkg("mismatch", { shapes: ["leak"] }, plugin(register("leak")));
  pkg("broken", {}, plugin(register("partial") + 'throw Error("injected")'));
  pkg("bad-import", {}, 'require("./absent-dependency")');
  pkg("duplicate", { commands: ["first", "help"] }, plugin(register("first") + register("help")));
  pkg("node_modules/ok", { commands: ["ok"] }, plugin(register("ok")));
  const registry = baseRegistry();
  const errors = [];
  const loader = new PluginLoader(registry, msg => errors.push(msg));
  const config = path.join(dir, "config.json");
  fs.writeFileSync(config, JSON.stringify({ plugins: [
    { module: "./disabled", enabled: false }, ...["absent", "missing-default", "mismatch", "broken", "bad-import", "duplicate"]
      .map(name => ({ module: "./" + name })), { module: "ok", options: "received" },
  ] }));
  loader.load(config);
  assert.equal(errors.length, 6);
  assert.equal(errors[0], "error: plugin not found: ./absent");
  assert.equal(errors[1], "error: plugin has no default export: ./missing-default");
  assert.equal(errors[2], "error: plugin manifest mismatch: mismatch (declared: shapes/leak, registered: commands/leak)");
  assert.equal(errors[3], "error: plugin failed to activate: broken (injected)");
  assert.match(errors[4], /^error: plugin failed to activate: bad-import/);
  assert.equal(errors[5], "error: duplicate registration: commands/help");
  assert.equal(registry.command("ok").run(), "received");
  for (const name of ["disabled", "leak", "partial", "first"]) assert.equal(registry.command(name), undefined);
  for (const value of ["{", '{"plugins":[{"module":"ok"},{}]}']) {
    fs.writeFileSync(config, value);
    assert.ok(createEditor(config, s => errors.push(s)).help.includes("canvas"));
    assert.equal(errors.at(-1), "error: invalid plugin config");
  }
});
