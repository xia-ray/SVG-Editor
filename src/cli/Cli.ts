import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { Session } from '../application/Session.js';
import { CommandParser } from './CommandParser.js';
export class Cli {
  constructor(private readonly session = new Session(), private readonly parser = new CommandParser()) {}
  executeLine(line: string): string[] {
    try { const action = this.parser.parse(line); return action ? this.session.Execute(action) : []; }
    catch (error) { return [`error: ${(error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, ' ')}`]; }
  }
  async run(input: Readable = process.stdin, output: Writable = process.stdout): Promise<void> {
    const terminal = input === process.stdin && !!process.stdin.isTTY && output === process.stdout && !!process.stdout.isTTY;
    const reader = createInterface({ input, output, terminal, crlfDelay: Infinity });
    let closed = false;
    reader.on('close', () => { closed = true; });
    output.write("svg-editor 0.1 - type 'help' for commands\n");
    reader.setPrompt('svg> ');
    const prompt = (): void => {
      if (!terminal) output.write('svg> ');
      else if (!closed) reader.prompt();
    };
    prompt();
    for await (const line of reader) {
      for (const result of this.executeLine(line)) output.write(result + '\n');
      prompt();
    }
  }
}
