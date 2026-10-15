import type { Session } from '../Session/Session.js';
/** An operation on the current session, with an explicit history policy. */
export interface Action {
  readonly historyPolicy: 'edit' | 'barrier' | 'preserve' | 'control';
  Execute(session: Session): string[];
}
/** Editing actions retain only the information needed to reverse their own effects. */
export interface ReversibleAction extends Action {
  readonly historyPolicy: 'edit';
  Revert(session: Session): string[];
}
/** Check the inverse capability before executing an edit that would enter history. */
export function isReversible(action: Action): action is ReversibleAction {
  return (
    action.historyPolicy === 'edit' && 'Revert' in action && typeof action.Revert === 'function'
  );
}
