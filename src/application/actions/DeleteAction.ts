import { EditAction } from '../EditAction.js';
import type { Session } from '../Session.js';
import type { RemovedSubtree } from '../../domain/RemovedSubtree.js';
export class DeleteAction extends EditAction {
  private removed?: RemovedSubtree;
  constructor(private readonly id: string) { super(); }
  Execute(session: Session): string[] {
    const label = session.document.find(this.id).label;
    this.removed = session.document.removeSubtree(this.id); return [`${label} deleted`];
  }
  Revert(session: Session): string[] {
    session.document.restoreSubtree(this.removed!);
    const shape = session.document.find(this.id); return [`${shape.label} restored into ${shape.parentId === null ? 'svg' : session.document.find(shape.parentId).label}`];
  }
}
