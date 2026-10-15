import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
export class ReadAction implements Action {
  readonly historyPolicy = 'barrier' as const;
  constructor(private readonly path: string) {}
  Execute(session: Session): string[] {
    const result = session.storage.read(this.path); session.replaceDocument(result.document, this.path);
    return [...result.warnings, `read ${this.path} (${result.document.size} elements)`];
  }
}
