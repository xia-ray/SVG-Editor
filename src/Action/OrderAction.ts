import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { Placement } from '../Graph/Placement.js';
/** Share exact sibling-order restoration for front and back actions. */
export abstract class OrderAction extends EditAction {
  private previous?: Placement;
  constructor(
    private readonly id: string,
    private readonly front: boolean,
  ) {
    super();
  }
  Execute(session: Session): string[] {
    const document = session.graph;
    this.previous = document.placement(this.id);
    document.reorder(this.id, this.front);
    return [`${document.find(this.id).label} moved to ${this.front ? 'front' : 'back'}`];
  }
  Revert(session: Session): string[] {
    session.graph.reparent(this.id, this.previous!.parentId, this.previous!.index);
    return [`${session.graph.find(this.id).label} order restored`];
  }
}
