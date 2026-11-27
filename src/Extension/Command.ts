import type { Command as Invocation } from '../Command/Command.js';
import type { CommandArgument } from '../Cli/CommandArgument.js';

/** A registered command definition; parsing creates a fresh executable request. */
export interface Command {
  readonly name: string;
  readonly syntax: string;
  parse(tokens: readonly CommandArgument[]): Invocation;
}
