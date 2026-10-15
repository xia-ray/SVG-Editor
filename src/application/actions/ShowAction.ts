import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
export class ShowAction implements Action {
  readonly historyPolicy = 'preserve' as const;
  constructor(private readonly id: string) {}
  Execute(session: Session): string[] { return [session.document.show(this.id)]; }
}
