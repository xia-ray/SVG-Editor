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
    const shape = this.removed!.nodes[0]!;
    const parent = this.removed!.placement.parentId;
    const message = `${shape.label} restored into ${parent === null ? 'svg' : session.graph.find(parent).label}`;
    session.graph.restoreSubtree(this.removed!);
    return [message];
  }
}
