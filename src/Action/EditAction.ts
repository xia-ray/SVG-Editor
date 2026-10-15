import type { ReversibleAction } from './Action.js';
import type { Session } from '../Session/Session.js';
/** Base for edits with command-specific inverse data; no snapshots or session ownership. */
export abstract class EditAction implements ReversibleAction {
  readonly historyPolicy = 'edit' as const;
  abstract Execute(session: Session): string[];
  abstract Revert(session: Session): string[];
}
