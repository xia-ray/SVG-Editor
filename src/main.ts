import { assemble } from './assemble.js';
import type { AssemblyOptions } from './assemble.js';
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
  storage?: DocumentStore,
  options: AssemblyOptions = { builtinsOnly: true },
): Promise<Session | null> {
  const { registry, host } = await assemble((message) => output.write(message + '\n'), options);
  const cli = new Cli(input, output, registry);
  const store = storage ?? { read: (path: string) => readSvg(path, registry), save: saveSvg };
  let session: Session | null = null;
  try {
    while (true) {
      const command = await cli.nextCommand();
      if (command === null) break;
      try {
        const result = command.Execute(session, store);
        session = result.session;
        result.output.forEach((message) => cli.print(message));
      } catch (error) {
        // A failed command must not replace the active session.
        cli.printError(error);
      }
    }
  } finally {
    cli.close();
    host.dispose();
  }
  return session;
}

/** CLI option handling is also used by the compiled compatibility entry point. */
export async function runCli(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0) await main(process.stdin, process.stdout, undefined, {});
  else if (args.length === 1 && args[0] === '--builtins-only') await main();
  else if (args.length === 2 && args[0] === '--config')
    await main(process.stdin, process.stdout, undefined, { config: args[1] });
  else process.stdout.write('error: usage: svg-editor [--builtins-only | --config <path>]\n');
}
// Tests may import main without starting an interactive terminal.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await runCli();
