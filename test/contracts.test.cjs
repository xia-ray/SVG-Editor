const test = require("node:test");
const assert = require("node:assert/strict");
const { baseRegistry } = require("../dist/src/host/assembly");
const { Editor } = require("../dist/src/commands/Editor");

test("malformed extensions report their contract failure without publishing partial work", () => {
  const registry = baseRegistry();
  const register = (category, item) => registry.install({ name: item.name, contributes: { [category]: [item.name] } },
    { activate(ctx) { ctx.register(category, item); } });
  assert.throws(() => register("commands", { name: "missing-run" }), /invalid registration: commands\/missing-run/);
  assert.equal(registry.command("missing-run"), undefined);
  register("commands", { name: "bad", syntax: "bad", min: 0, max: 0, run: () => 123 });
  register("decorators", { name: "multiline", suffix: () => "a\nb" });
  register("shapes", { name: "bad-shape", tag: "g", empty() {}, create: () => ({ id: "wrong" }) });
  const editor = new Editor(registry);
  editor.execute(["init"]);
  assert.throws(() => editor.execute(["bad"]), /invalid command result: bad/);
  assert.throws(() => editor.execute(["tree"]), /invalid tree decoration: multiline/);
  assert.throws(() => editor.execute(["create", "bad-shape", "new"]), /invalid shape provider: bad-shape/);
  assert.equal(editor.document.count, 0);
  assert.throws(() => editor.execute(["undo"]), /undo not allowed after io command/);
});
