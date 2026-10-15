import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { RemovedSubtree } from '../Graph/RemovedSubtree.js';
/** Detach a subtree and retain its objects and placement for exact restoration. */
export class DeleteAction extends EditAction {
  private removed?: RemovedSubtree;
  constructor(private readonly id: string) {
    super();
  }
  Execute(session: Session): string[] {
    const label = session.graph.find(this.id).label;
    this.removed = session.graph.removeSubtree(this.id);
    return [`${label} deleted`];
  }
  Revert(session: Session): string[] {
    session.graph.restoreSubtree(this.removed!);
    const shape = session.graph.find(this.id);
    return [
      `${shape.label} restored into ${shape.parentId === null ? 'svg' : session.graph.find(shape.parentId).label}`,
    ];
  }
}
