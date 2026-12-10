import { createInterface } from "node:readline";
import { createEditor } from "../host/assembly";
import { Tokenizer } from "./Tokenizer";

const args = process.argv.slice(2);
const config = args.indexOf("--config");
const editor = createEditor(config < 0 ? undefined : args[config + 1] ?? "", console.log, args.includes("--base"));
const input = createInterface({ input: process.stdin, output: process.stdout, prompt: "svg> " });
console.log("svg-editor 0.1 — type 'help' for commands");
input.prompt();
input.on("line", line => {
  try {
    const tokens = Tokenizer.split(line);
    if (tokens.length) console.log(editor.execute(tokens));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log("error: " + message.replace(/[\r\n]+/g, " "));
  }
  input.prompt();
});
