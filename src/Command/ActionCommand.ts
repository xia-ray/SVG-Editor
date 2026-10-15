import type { DocumentStore } from '../Document/DocumentStore.js';
import type { Session } from '../Session/Session.js';
import type { Action } from '../Action/Action.js';
import type { Command } from './Command.js';
/** Delegates an action through Session; concrete action construction belongs to the parser. */
export abstract class ActionCommand implements Command {
  constructor(protected readonly action: Action) {}
  Execute(
    session: Session | null,
    _storage: DocumentStore,
  ): { session: Session; output: string[] } {
    if (session === null) throw new Error("no document. use 'init' or 'read' first");
    return { session, output: session.Execute(this.action) };
  }
}
