import { EditAction } from '../EditAction.js';
import type { Session } from '../Session.js';
import { ShapeFactory } from '../../domain/ShapeFactory.js';
export class CreateAction extends EditAction {
  constructor(private readonly type: string, private readonly id: string, private readonly params: readonly string[], private readonly parentId: string | null = null) { super(); }
  Execute(session: Session): string[] {
    const document = session.document;
    document.assertNewId(this.id);
    if (this.parentId !== null) document.container(this.parentId);
    const shape = new ShapeFactory().create(this.type, this.id, this.params);
    document.insert(shape, this.parentId);
    return [`${shape.label} created${this.parentId === null ? '' : ` in ${document.find(this.parentId).label}`}`];
  }
  Revert(session: Session): string[] {
    const label = session.document.find(this.id).label; session.document.deleteSubtree(this.id); return [`${label} creation undone`];
  }
}
