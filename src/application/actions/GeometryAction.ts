import { EditAction } from '../EditAction.js';
import type { Session } from '../Session.js';
import type { SvgShape } from '../../domain/SvgShape.js';
export abstract class GeometryAction extends EditAction {
  private previous: { id: string; values: Record<string, number> }[] = [];
  constructor(protected readonly id: string) { super(); }
  protected abstract apply(shape: SvgShape): void;
  protected abstract summary(shape: SvgShape): string;
  Execute(session: Session): string[] {
    const document = session.document; const shape = document.find(this.id);
    const previous: typeof this.previous = [];
    const collect = (node: SvgShape): void => {
      const values = node.geometryValues();
      if (Object.keys(values).length) previous.push({ id: node.id, values });
      node.childIds.forEach(id => collect(document.find(id)));
    };
    collect(shape); this.apply(shape); this.previous = previous;
    return [this.summary(shape)];
  }
  Revert(session: Session): string[] {
    // Restore only geometry touched by this action, avoiding floating-point inverse drift.
    for (const previous of this.previous) for (const [key, value] of Object.entries(previous.values)) session.document.find(previous.id).setAttribute(key, String(value));
    return [`${session.document.find(this.id).label} geometry restored`];
  }
}
