import { EditAction } from '../EditAction.js';
import type { Session } from '../Session.js';
import type { Placement } from '../../domain/Placement.js';
export abstract class OrderAction extends EditAction {
  private previous?: Placement;
  constructor(private readonly id: string, private readonly front: boolean) { super(); }
  Execute(session: Session): string[] {
    const document = session.document; this.previous = document.placement(this.id); document.reorder(this.id, this.front);
    return [`${document.find(this.id).label} moved to ${this.front ? 'front' : 'back'}`];
  }
  Revert(session: Session): string[] {
    session.document.reparent(this.id, this.previous!.parentId, this.previous!.index); return [`${session.document.find(this.id).label} order restored`];
  }
}
