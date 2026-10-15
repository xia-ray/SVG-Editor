import type { Action } from './Action.js';
import type { Session } from './Session.js';
export abstract class EditAction implements Action {
  readonly historyPolicy = 'edit' as const;
  abstract Execute(session: Session): string[];
  abstract Revert(session: Session): string[];
}
