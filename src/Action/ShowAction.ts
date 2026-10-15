import type { Action } from './Action.js';
import type { Session } from '../Session/Session.js';
/** Report a shape and its parent without changing history. */
export class ShowAction implements Action {
  readonly historyPolicy = 'preserve' as const;
  constructor(private readonly id: string) {}
  Execute(session: Session): string[] {
    return [session.graph.show(this.id)];
  }
}
