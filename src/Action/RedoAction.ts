import type { Action } from './Action.js';
import type { Session } from '../Session/Session.js';
/** Request redo through the session interface; never record this control action. */
export class RedoAction implements Action {
  readonly historyPolicy = 'control' as const;
  Execute(session: Session): string[] {
    return session.Redo();
  }
}
