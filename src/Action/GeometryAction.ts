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
  protected abstract apply(shape: SvgShape): void;
  protected abstract summary(shape: SvgShape): string;
  Execute(session: Session): string[] {
    const document = session.graph;
    const shape = document.find(this.id);
    const previous: typeof this.previous = [];
    const collect = (node: SvgShape): void => {
      const values = node.geometryValues();
      if (Object.keys(values).length) previous.push({ id: node.id, values });
      node.childIds.forEach((id) => collect(document.find(id)));
    };
    collect(shape);
    this.apply(shape);
    this.previous = previous;
    return [this.summary(shape)];
  }
  Revert(session: Session): string[] {
    // Restore only geometry touched by this action, avoiding floating-point inverse drift.
    for (const previous of this.previous)
      session.graph.find(previous.id).restoreGeometry(previous.values);
    return [`${session.graph.find(this.id).label} geometry restored`];
  }
}
