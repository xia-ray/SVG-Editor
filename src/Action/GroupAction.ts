import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { Placement } from '../Graph/Placement.js';
/** Group selected subtrees and retain their original parents and sibling positions. */
export class GroupAction extends EditAction {
  private previous: Placement[] = [];
  constructor(
    private readonly id: string,
    private readonly members: readonly string[],
  ) {
    super();
  }
  Execute(session: Session): string[] {
    const document = session.graph;
    const previous = this.members.map((id) => document.placement(id));
    document.group(this.id, this.members);
    this.previous = previous;
    return [`g#${this.id} created with ${this.members.length} children`];
  }
  Revert(session: Session): string[] {
    const document = session.graph;
    for (const p of this.previous) document.reparent(p.id, p.parentId);
    document.deleteSubtree(this.id);
    document.restorePlacements(this.previous);
    return [`g#${this.id} grouping undone`];
  }
}
