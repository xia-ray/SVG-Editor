import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
export class UndoAction implements Action {
  readonly historyPolicy = 'control' as const;
  Execute(session: Session): string[] { return session.Undo(); }
}
