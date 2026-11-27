import type { Command } from '../Extension/Command.js';
import type { Command as Invocation } from './Command.js';
import type { CommandArgument } from '../Cli/CommandArgument.js';
import { countArguments } from '../Cli/arguments.js';
/** Built-in metadata wrapper; each parse creates a fresh invocation. */
export class CommandDefinition implements Command {
  constructor(
    readonly name: string,
    readonly syntax: string,
    private readonly min: number,
    private readonly max: number,
    private readonly build: (args: string[], tokens: readonly CommandArgument[]) => Invocation,
  ) {}
  parse(tokens: readonly CommandArgument[]): Invocation {
    const values = tokens.map((token) => token.value);
    countArguments(values, this.min, this.max, this.syntax);
    return this.build(values, tokens);
  }
}
