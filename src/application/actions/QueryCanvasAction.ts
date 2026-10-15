import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
export class QueryCanvasAction implements Action {
  readonly historyPolicy = 'preserve' as const;
  Execute(session: Session): string[] { return [`canvas ${session.document.width}x${session.document.height}`]; }
}
