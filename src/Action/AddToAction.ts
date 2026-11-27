import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { Placement } from '../Graph/Placement.js';
/** Move a subtree to the end of a container and retain its original placement. */
export class AddToAction extends EditAction {
  private previous?: Placement;
  constructor(
    private readonly containerId: string,
    private readonly id: string,
  ) {
    super();
  }
  Execute(session: Session): string[] {
    const document = session.graph;
    document.container(this.containerId);
    const previous = document.placement(this.id);
    const message = `${document.find(this.id).label} moved into g#${this.containerId}`;
    document.reparent(this.id, this.containerId);
    this.previous = previous;
    return [message];
  }
  Revert(session: Session): string[] {
    const message = `${session.graph.find(this.id).label} parent and order restored`;
    session.graph.reparent(this.id, this.previous!.parentId, this.previous!.index);
    return [message];
  }
}
