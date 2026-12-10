import { createInterface } from "node:readline";
import { Editor } from "../commands/Editor";
import { Tokenizer } from "./Tokenizer";

const editor = new Editor();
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
