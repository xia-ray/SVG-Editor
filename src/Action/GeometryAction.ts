import { EditAction } from './EditAction.js';
import type { Session } from '../Session/Session.js';
import type { Geometry } from '../Graph/ShapeConfig.js';
import type { SvgShape } from '../Graph/Shape/SvgShape.js';
/** Share selective geometry undo state while subclasses define movement or scaling. */
export abstract class GeometryAction extends EditAction {
  private previous: { id: string; values: Geometry }[] = [];
  constructor(protected readonly id: string) {
    super();
  }
  protected abstract validate(shape: SvgShape): void;
  protected abstract prepare(shape: SvgShape): () => void;
  protected abstract summary(shape: SvgShape): string;
  Execute(session: Session): string[] {
    const document = session.graph;
    const shape = document.find(this.id);
    this.validate(shape);
    const previous: typeof this.previous = [];
    const replacements: (() => void)[] = [];
    const collect = (node: SvgShape): void => {
      const values = node.geometryValues();
      if (!node.isContainer) {
        previous.push({ id: node.id, values });
        replacements.push(this.prepare(node));
      }
      node.childIds.forEach((id) => collect(document.find(id)));
    };
    collect(shape);
    const message = this.summary(shape);
    replacements.forEach((replace) => replace());
    this.previous = previous;
    return [message];
  }
  Revert(session: Session): string[] {
    // Restore only geometry touched by this action, avoiding floating-point inverse drift.
    const replacements = this.previous.map((previous) =>
      session.graph.find(previous.id).prepareGeometry(previous.values),
    );
    const message = `${session.graph.find(this.id).label} geometry restored`;
    replacements.forEach((replace) => replace());
    return [message];
  }
}
