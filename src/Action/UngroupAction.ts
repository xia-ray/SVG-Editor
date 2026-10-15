import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { Placement } from '../Graph/Placement.js';
import type { Group } from '../Graph/Shape/Group.js';
/** Promote children into the parent while retaining the emptied group for undo. */
export class UngroupAction extends EditAction {
  private group?: Group;
  private previous?: Placement;
  private children: readonly string[] = [];
  constructor(private readonly id: string) {
    super();
  }
  Execute(session: Session): string[] {
    const document = session.graph;
    const group = document.container(this.id);
    const previous = document.placement(this.id);
    const children = group.childIds;
    document.ungroup(this.id);
    this.group = group;
    this.previous = previous;
    this.children = children;
    return [`g#${this.id} ungrouped`];
  }
  Revert(session: Session): string[] {
    const document = session.graph;
    document.insert(this.group!, this.previous!.parentId, this.previous!.index);
    this.children.forEach((id) => document.reparent(id, this.id));
    return [`g#${this.id} restored`];
  }
}
