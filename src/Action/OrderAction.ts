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
    const previous = document.placement(this.id);
    const message = `${document.find(this.id).label} moved to ${this.front ? 'front' : 'back'}`;
    document.reorder(this.id, this.front);
    this.previous = previous;
    return [message];
  }
  Revert(session: Session): string[] {
    const message = `${session.graph.find(this.id).label} order restored`;
    session.graph.reparent(this.id, this.previous!.parentId, this.previous!.index);
    return [message];
  }
}
