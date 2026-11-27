import type { ShapeConfig } from '../Graph/ShapeConfig.js';
import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
/** Create one shape; its inverse removes the created subtree. */
export class CreateAction extends EditAction {
  constructor(
    private readonly id: string,
    private readonly config: ShapeConfig,
    private readonly parentId: string | null = null,
    private readonly registry?: ExtensionRegistry,
  ) {
    super();
  }
  Execute(session: Session): string[] {
    const document = session.graph;
    document.assertNewId(this.id);
    if (this.parentId !== null) document.container(this.parentId);
    const tree = (this.registry ?? session.extensions).create(this.id, this.config);
    const shape = tree.shape;
    const message = `${shape.creationSummary}${this.parentId === null ? '' : ` in ${document.find(this.parentId).label}`}`;
    document.insertSubtree(tree, this.parentId);
    return [message];
  }
  Revert(session: Session): string[] {
    const label = session.graph.find(this.id).label;
    session.graph.deleteSubtree(this.id);
    return [`${label} creation undone`];
  }
}
