import type { Command } from '../Command/Command.js';
import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { tokenize } from './tokenize.js';
import { countArguments } from './arguments.js';

/** Generic dispatch. Concrete optional commands are unknown to this parser. */
export function parseCommand(
  line: string,
  print: (message: string) => void,
  registry: ExtensionRegistry,
): Command | undefined {
  const tokens = tokenize(line);
  if (!tokens.length) return undefined;
  const name = tokens[0]!.value;
  if (name === 'help') {
    countArguments(
      tokens.slice(1).map((token) => token.value),
      0,
      0,
      'help',
    );
    registry.values('commands').forEach((command) => print(command.syntax));
    print('help');
    registry.values('shapes').forEach((shape) => print(shape.syntax));
    return undefined;
  }
  return registry.command(name).parse(tokens.slice(1));
}
