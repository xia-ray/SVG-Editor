import type { Command } from './Command.js';
import type { Session } from '../Session/Session.js';
import type { ModelView } from '../Extension/ModelView.js';
/** Public adapter gives command plugins immutable document access, never Session. */
export class QueryCommand implements Command {
  constructor(
    private readonly query: (document: ModelView | null) => string[],
    private readonly requiresDocument = true,
  ) {}
  Execute(session: Session | null): { session: Session | null; output: string[] } {
    if (this.requiresDocument && !session)
      throw new Error("no document. use 'init' or 'read' first");
    return { session, output: this.query(this.requiresDocument ? session!.graph.view() : null) };
  }
}
