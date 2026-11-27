import { QueryCommand, countArguments } from '../../src/Extension/index.js';
import type { Command, CommandArgument, DirectoryReader } from '../../src/Extension/index.js';
/** Client of DirectoryReader; sorting and CLI presentation stay independent of Node. */
export class DirCommand implements Command {
  readonly name = 'dir';
  readonly syntax = 'dir';
  constructor(
    private readonly directory: DirectoryReader,
    private readonly cwd: string,
  ) {}
  parse(tokens: readonly CommandArgument[]): QueryCommand {
    countArguments(
      tokens.map((token) => token.value),
      0,
      0,
      this.syntax,
    );
    return new QueryCommand(() => {
      try {
        const rank = { directory: 0, file: 1, link: 2, other: 3 };
        const markers = { directory: 'DIR', file: 'FILE', link: 'LINK', other: 'OTHER' };
        const entries = [...this.directory.read(this.cwd)]
          .filter((entry) => entry.name !== '.' && entry.name !== '..')
          .sort(
            (a, b) =>
              rank[a.kind] - rank[b.kind] || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
          );
        return entries.length
          ? entries.map((entry) => `[${markers[entry.kind]}]  ${entry.name}`)
          : ['(empty directory)'];
      } catch {
        throw new Error(`cannot read directory: ${this.cwd}`);
      }
    }, false);
  }
}
