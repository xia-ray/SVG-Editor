import type { ShapeConfig } from '../Graph/ShapeConfig.js';
import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import { createShape } from '../Graph/ShapeFactory.js';
/** Create one shape; its inverse removes the created subtree. */
export class CreateAction extends EditAction {
  constructor(
    private readonly id: string,
    private readonly config: ShapeConfig,
    private readonly parentId: string | null = null,
  ) {
    super();
  }
  Execute(session: Session): string[] {
    const document = session.graph;
    document.assertNewId(this.id);
    if (this.parentId !== null) document.container(this.parentId);
    const shape = createShape(this.id, this.config);
    document.insert(shape, this.parentId);
    return [
      `${shape.label} created${this.parentId === null ? '' : ` in ${document.find(this.parentId).label}`}`,
    ];
  }
  Revert(session: Session): string[] {
    const label = session.graph.find(this.id).label;
    session.graph.deleteSubtree(this.id);
    return [`${label} creation undone`];
  }
}
