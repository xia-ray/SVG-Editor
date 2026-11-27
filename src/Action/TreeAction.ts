import { TreeRenderer } from '../Graph/TreeRenderer.js';
import type { Action } from './Action.js';
import type { Session } from '../Session/Session.js';
/** Render a document tree or selected subtree without changing history. */
export class TreeAction implements Action {
  readonly historyPolicy = 'preserve' as const;
  constructor(private readonly id?: string) {}
  Execute(session: Session): string[] {
    return [
      new TreeRenderer(session.extensions.values('decorators')).render(session.graph, this.id),
    ];
  }
}
