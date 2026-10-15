import { EditAction } from '../EditAction.js';
import type { Session } from '../Session.js';
import type { Placement } from '../../domain/Placement.js';
import type { Group } from '../../domain/Group.js';
export class UngroupAction extends EditAction {
  private group?: Group;
  private previous?: Placement;
  private children: readonly string[] = [];
  constructor(private readonly id: string) { super(); }
  Execute(session: Session): string[] {
    const document = session.document; const group = document.container(this.id);
    const previous = document.placement(this.id); const children = group.childIds;
    document.ungroup(this.id); this.group = group; this.previous = previous; this.children = children;
    return [`g#${this.id} ungrouped`];
  }
  Revert(session: Session): string[] {
    const document = session.document; document.insert(this.group!, this.previous!.parentId, this.previous!.index);
    this.children.forEach(id => document.reparent(id, this.id)); return [`g#${this.id} restored`];
  }
}
