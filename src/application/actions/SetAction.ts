import { EditAction } from '../EditAction.js';
import type { Session } from '../Session.js';
export class SetAction extends EditAction {
  private previous?: string;
  constructor(private readonly id: string, private readonly name: string, private readonly value: string) { super(); }
  Execute(session: Session): string[] {
    const shape = session.document.find(this.id); const previous = shape.getAttribute(this.name);
    shape.setAttribute(this.name, this.value); this.previous = previous;
    return [`${shape.label} updated: ${this.name}=${JSON.stringify(this.value)}`];
  }
  Revert(session: Session): string[] {
    const shape = session.document.find(this.id);
    if (this.previous === undefined) shape.unsetStyle(this.name); else shape.setAttribute(this.name, this.previous);
    return [`${shape.label} restored: ${this.name}=${this.previous === undefined ? '(unset)' : JSON.stringify(this.previous)}`];
  }
}
