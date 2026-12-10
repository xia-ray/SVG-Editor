const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const fixtures = path.resolve(__dirname, "../doc/transcript");
const main = path.resolve(__dirname, "../dist/src/cli/main.js");

function prepare(cwd) {
  fs.mkdirSync(path.join(cwd, "assets"));
  fs.writeFileSync(path.join(cwd, ".note"), "");
  fs.copyFileSync(path.join(fixtures, "other.svg"), path.join(cwd, "other.svg"));
}

function replay(cwd, name, args = [], executable = main) {
  return execFileSync(process.execPath, [executable, ...args], {
    input: fs.readFileSync(path.join(fixtures, name + ".txt")), cwd,
  });
}

module.exports = { fixtures, prepare, replay };
