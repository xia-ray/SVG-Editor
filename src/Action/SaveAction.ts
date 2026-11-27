import type { Action } from './Action.js';
import type { Session } from '../Session/Session.js';
/** Save the session's fixed graph through its fixed document, then request a history barrier. */
export class SaveAction implements Action {
  readonly historyPolicy = 'barrier' as const;
  constructor(private readonly path?: string) {}
  Execute(session: Session): string[] {
    session.document.save(session.graph, this.path);
    session.extensions.notify({ type: 'saved', document: session.graph.view() });
    return [`saved to ${session.document.path} (${session.graph.size} elements)`];
  }
}
