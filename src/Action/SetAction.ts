import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { ShapeAttr } from '../Graph/ShapeAttr.js';
/** Stateful inverse attributes include absence; no graph snapshots are retained. */
export class SetAction extends EditAction {
  private previous: readonly ShapeAttr[] = [];
  private readonly attributes: readonly ShapeAttr[];
  constructor(
    private readonly id: string,
    attributes: readonly ShapeAttr[],
  ) {
    super();
    this.attributes = [...attributes];
  }
  Execute(session: Session): string[] {
    const shape = session.graph.find(this.id);
    this.previous = shape.applyAttributes(this.attributes);
    return [`${shape.label} updated: ${this.describe(this.attributes)}`];
  }
  Revert(session: Session): string[] {
    const shape = session.graph.find(this.id);
    shape.restoreAttributes(this.previous);
    return [`${shape.label} restored: ${this.describe(this.previous)}`];
  }
  private describe(attributes: readonly ShapeAttr[]): string {
    return attributes
      .map((attr) => `${attr.name}=${attr.value === null ? '(unset)' : JSON.stringify(attr.value)}`)
      .join(', ');
  }
}
