import type { Session } from './Session.js';
export interface Action {
  readonly historyPolicy: 'edit' | 'barrier' | 'preserve' | 'control';
  Execute(session: Session): string[];
}
