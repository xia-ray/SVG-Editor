const test = require("node:test");
const assert = require("node:assert/strict");
const { default: plugin } = require("../dist/plugins/box/index");
const { Drawing } = require("../dist/src/api");

test("box package can activate, create, decorate and validate using only its extension context", () => {
  const slots = {};
  plugin.activate({ register(category, item) { slots[category] = item; } });
  const shape = slots.shapes.create("a", ["10", "20", "40", "60", "标题"]);
  assert.equal(shape.caption.summary, 'text#a-label  (30,55) "标题"');
  assert.equal(slots.decorators.suffix(shape), "(box)");
  slots.attributes.apply(shape, "fill", "green");
  slots.attributes.apply(shape, "label", "done");
  assert.equal(shape.frame.attribute("fill"), "green");
  assert.equal(shape.caption.content, "done");
  assert.equal(slots.attributes.handles(shape.frame, "label"), false);
  const drawing = new Drawing();
  drawing.add(shape);
  const copy = drawing.clone().locate("a").shape;
  assert.equal(copy.caption.content, "done");
  copy.remove(copy.frame);
  assert.throws(() => slots.shapes.validate(copy), /requires rect#a-rect/);
  assert.equal(shape.frame.id, "a-rect");
});
