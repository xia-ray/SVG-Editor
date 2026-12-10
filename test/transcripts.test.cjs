const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { fixtures, prepare, replay } = require("../scripts/transcript.cjs");

for (const [name, golden, base] of [
  ["cli-1", "final-codex", true], ["cli-1", "cli-1", false], ["box", "box", false], ["plugins", "plugins", false],
]) {
  test("byte-for-byte code/config assembly and recorded output: " + golden, t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "svg-transcript-"));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    prepare(cwd);
    const code = replay(cwd, name, base ? ["--base"] : []);
    // Restore the initial directory for the two sessions which save a document.
    const savedName = { "cli-1": "demo.svg", box: "flowchart-box.svg" }[name];
    let saved;
    if (savedName) {
      saved = fs.readFileSync(path.join(cwd, savedName));
      fs.unlinkSync(path.join(cwd, savedName));
    }
    const config = replay(cwd, name, ["--config", base ? path.join(fixtures, "base.json") : path.resolve("plugins.config.json")]);
    assert.deepEqual(code, config);
    assert.deepEqual(code, fs.readFileSync(path.join(fixtures, golden + ".stdout")));
    if (savedName) assert.deepEqual(fs.readFileSync(path.join(cwd, savedName)), saved);
  });
}
