import { EditAction } from './EditAction.js';
import { ChangePlanBuilder } from './ChangePlanBuilder.js';
import type { Session } from '../Session/Session.js';
import type { ShapeAttr } from '../Graph/ShapeAttr.js';
import { parseShapeAttr } from '../Graph/parseAttribute.js';

/** Prepare handler proposals and validate the whole batch before touching live state. */
export class SetAction extends EditAction {
  private previous: readonly { id: string; attributes: readonly ShapeAttr[] }[] = [];
  private readonly attributes?: readonly ShapeAttr[];
  private readonly attribute?: string;
  private readonly value?: string;
  constructor(
    private readonly id: string,
    attributes: readonly ShapeAttr[] | string,
    value?: string,
  ) {
    super();
    if (typeof attributes === 'string') {
      this.attribute = attributes;
      this.value = value!;
    } else this.attributes = [...attributes];
  }
  Execute(session: Session): string[] {
    const shape = session.graph.find(this.id);
    const builder = new ChangePlanBuilder();
    let display = this.attributes;
    if (this.attribute !== undefined) {
      const view = session.graph.view();
      const target = view.find(this.id);
      const matches = session.extensions
        .values('attributes')
        .filter((handler) => handler.handles(target, this.attribute!));
      if (matches.length > 1) throw new Error(`conflicting attribute handlers: ${this.attribute}`);
      if (matches.length) matches[0]!.prepare(target, this.attribute, this.value!, view, builder);
      else {
        display = [parseShapeAttr(this.attribute, this.value!)];
        builder.set(this.id, display);
      }
    } else builder.set(this.id, this.attributes!);
    const prepared = builder.build(session.graph);
    const message = `${shape.label} updated: ${display ? this.describe(display) : `${this.attribute}=${JSON.stringify(this.value)}`}`;
    prepared.change.commit();
    this.previous = prepared.inverse;
    return [message];
  }
  Revert(session: Session): string[] {
    const builder = new ChangePlanBuilder();
    this.previous.forEach((entry) => builder.set(entry.id, entry.attributes));
    const prepared = builder.build(session.graph, true);
    const label = session.graph.find(this.id).label;
    const message = `${label} restored: ${this.describe(this.previous.flatMap((entry) => entry.attributes))}`;
    prepared.change.commit();
    return [message];
  }
  private describe(attributes: readonly ShapeAttr[]): string {
    return attributes
      .map((attr) => `${attr.name}=${attr.value === null ? '(unset)' : JSON.stringify(attr.value)}`)
      .join(', ');
  }
}
