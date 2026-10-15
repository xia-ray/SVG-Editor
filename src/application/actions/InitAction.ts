import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
import { Document } from '../../domain/Document.js';
export class InitAction implements Action {
  readonly historyPolicy = 'barrier' as const;
  constructor(private readonly width = 800, private readonly height = 600) {}
  Execute(session: Session): string[] {
    const document = new Document(this.width, this.height); session.replaceDocument(document); return [`canvas ${document.width}x${document.height} created`];
  }
}
