import type { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { Cli } from './Cli/Cli.js';
import type { Session } from './Session/Session.js';
import { readSvg, saveSvg } from './Document/SvgStorage.js';
import type { DocumentStore } from './Document/DocumentStore.js';

/** Execute commands from Cli while retaining the current nullable session. */
export async function main(
  input: Readable = process.stdin,
  output: Writable = process.stdout,
  storage: DocumentStore = { read: readSvg, save: saveSvg },
): Promise<Session | null> {
  const cli = new Cli(input, output);
  let session: Session | null = null;
  try {
    while (true) {
      const command = await cli.nextCommand();
      if (command === null) break;
      try {
        const result = command.Execute(session, storage);
        session = result.session;
        result.output.forEach((message) => cli.print(message));
      } catch (error) {
        // A failed command must not replace the active session.
        cli.printError(error);
      }
    }
  } finally {
    cli.close();
  }
  return session;
}

// Tests may import main without starting an interactive terminal.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await main();
