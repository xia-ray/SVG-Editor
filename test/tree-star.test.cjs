const test = require("node:test");
const assert = require("node:assert/strict");
const { Drawing, Group, Text } = require("../dist/src/api");
const { ModifiedStar } = require("../dist/plugins/tree-star/ModifiedStar");

test("dirty stars compare content to the saved revision, propagate to ancestors and clear on undo", () => {
  const star = new ModifiedStar();
  const initial = new Drawing();
  const created = initial.clone();
  created.add(new Group("g"));
  created.add(new Text("t"), "g");
  const tree = (doc, saved) => doc.tree(undefined, shape => star.suffix(shape, doc, saved) ? " *" : "");
  assert.equal(tree(initial, initial), "svg (800x600)");
  assert.equal(tree(created, initial).split("*").length - 1, 3);
  assert.doesNotMatch(tree(created, created), /\*/);
  const edited = created.clone();
  edited.locate("t").shape.set("text", "updated");
  assert.equal(tree(edited, created).split("*").length - 1, 3);
  assert.doesNotMatch(tree(created, created), /\*/);
  assert.doesNotMatch(tree(created.clone(), created), /\*/);
  const removed = created.clone();
  removed.delete("t");
  assert.equal(tree(removed, created), "svg (800x600) *\n└── g#g *");
});
