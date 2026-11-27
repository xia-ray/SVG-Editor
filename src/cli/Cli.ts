import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { createInterface } from 'node:readline';
import type { Interface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import type { Command } from '../Command/Command.js';
import { parseCommand } from './parseCommand.js';

/** Owns input/output state, prompting and help; command execution stays in main. */
export class Cli {
  private readonly reader: Interface;
  private readonly lines: AsyncIterator<string>;
  private readonly terminal: boolean;
  private closed = false;
  constructor(
    input: Readable,
    private readonly output: Writable,
    private readonly extensions: ExtensionRegistry,
  ) {
    this.terminal =
      input === process.stdin &&
      !!process.stdin.isTTY &&
      output === process.stdout &&
      !!process.stdout.isTTY;
    this.reader = createInterface({ input, output, terminal: this.terminal, crlfDelay: Infinity });
    // Attach the iterator immediately so buffered/piped input is not lost before nextCommand().
    this.lines = this.reader[Symbol.asyncIterator]();
    this.reader.on('close', () => {
      this.closed = true;
    });
    this.reader.setPrompt('svg> ');
    this.print("svg-editor 0.1 - type 'help' for commands");
  }
  /** Skip comments, help and malformed input; return the next command, or null only at EOF. */
  async nextCommand(): Promise<Command | null> {
    while (true) {
      // EOF may have closed readline while the iterator still has buffered lines to deliver.
      if (!this.terminal) this.output.write('svg> ');
      else if (!this.closed) this.reader.prompt();
      const line = await this.lines.next();
      if (line.done) return null;
      try {
        const command = parseCommand(line.value, (message) => this.print(message), this.extensions);
        if (command) return command;
      } catch (error) {
        this.printError(error);
      }
    }
  }
  /** Write a command result or a CLI-owned help message. */
  print(message: string): void {
    this.output.write(message + '\n');
  }
  /** Keep all failures on one output line with the required prefix. */
  printError(error: unknown): void {
    this.print(
      `error: ${(error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, ' ')}`,
    );
  }
  /** Release readline listeners when the main loop ends or exits exceptionally. */
  close(): void {
    this.reader.close();
  }
}
