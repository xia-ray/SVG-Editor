import type { Action } from '../Action.js';
import type { Session } from '../Session.js';
export class ResizeCanvasAction implements Action {
  readonly historyPolicy = 'barrier' as const;
  constructor(private readonly width: number, private readonly height: number) {}
  Execute(session: Session): string[] { session.document.resize(this.width, this.height); return [`canvas resized to ${this.width}x${this.height}`]; }
}
