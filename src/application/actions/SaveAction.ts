import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
export class SaveAction implements Action {
  readonly historyPolicy = 'barrier' as const;
  constructor(private readonly path?: string) {}
  Execute(session: Session): string[] {
    const document = session.document; const path = this.path ?? session.filePath;
    if (!path) throw new Error('no file path. use save <file.svg>');
    session.storage.save(document, path); session.rememberPath(path); return [`saved to ${path} (${document.size} elements)`];
  }
}
