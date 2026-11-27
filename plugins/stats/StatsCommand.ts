import { QueryCommand, countArguments } from '../../src/Extension/index.js';
import type { Command, CommandArgument } from '../../src/Extension/index.js';
/** Container capability counts empty containers correctly; nodes are already DFS ordered. */
export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly syntax = 'stats';
  parse(tokens: readonly CommandArgument[]): QueryCommand {
    countArguments(
      tokens.map((token) => token.value),
      0,
      0,
      this.syntax,
    );
    return new QueryCommand((document) => {
      const counts = new Map<string, number>();
      let containers = 0,
        total = 0;
      for (const node of document!.nodes) {
        if (node.isContainer) containers++;
        else {
          counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1);
          total++;
        }
      }
      const prefix = [...counts].map(([type, count]) => `${type}: ${count}`).join('  ');
      return [`${prefix ? prefix + '  ' : ''}(total ${total}, containers ${containers})`];
    });
  }
}
