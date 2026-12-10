const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function providers() {
  let badge, symbols;
  const vscode = {
    FileType: { File: 1, Directory: 2 },
    workspace: { fs: { stat: async uri => ({ type: uri.type }) } },
    FileDecoration: class { constructor(badge) { this.badge = badge; } },
    Range: class { constructor(start, end) { Object.assign(this, { start, end }); } },
    DocumentSymbol: class { constructor(name, _, kind, range, selectionRange) { Object.assign(this, { name, range, selectionRange }); } },
    SymbolKind: { Object: 1 },
    window: { registerFileDecorationProvider(provider) { badge = provider; } },
    languages: { registerDocumentSymbolProvider(selector, provider) { symbols = provider; } },
  };
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.resolve("extension/dist/extension.js"), "utf8"), {
    module, exports: module.exports, require: id => id === "vscode" ? vscode : require(id),
  });
  module.exports.activate({ subscriptions: [] });
  return { badge, symbols };
}

test("Explorer decorates only SVG files, including uppercase extensions", async () => {
  const { badge } = providers();
  for (const [path, type, expected] of [["/a.SVG", 1, "[]"], ["/folder.svg", 2], ["/a.txt", 1]]) {
    assert.equal((await badge.provideFileDecoration({ path, type }))?.badge, expected);
  }
});

test("Outline resolves nested, anonymous and multiline elements after edits and incomplete XML", () => {
  const { symbols } = providers();
  let text = '<svg>\r\n<!--🙂--><g id="scene"><g><text\n id="title">ok</text><path/></g></g></svg>';
  const doc = { getText: () => text, positionAt: offset => offset };
  const read = () => symbols.provideDocumentSymbols(doc);
  const group = read()[0].children[0];
  assert.equal(group.name, "g#scene");
  const [title, pathNode] = group.children[0].children;
  assert.equal(title.name, "text#title");
  assert.equal(text.slice(title.range.start, title.range.end), '<text\n id="title">ok</text>');
  assert.equal(text.slice(title.selectionRange.start, title.selectionRange.end), "<text");
  assert.equal(pathNode.name, "path");
  text = "<svg><";
  assert.equal(read().length, 0);
  text = "<svg><ellipse id='updated'/></svg>";
  assert.equal(read()[0].children[0].name, "ellipse#updated");
});
