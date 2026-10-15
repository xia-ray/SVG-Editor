import type { Action } from './Action.js';
import type { Session } from '../Session/Session.js';
/** Report canvas dimensions without changing history. */
export class QueryCanvasAction implements Action {
  readonly historyPolicy = 'preserve' as const;
  Execute(session: Session): string[] {
    return [`canvas ${session.graph.width}x${session.graph.height}`];
  }
}
