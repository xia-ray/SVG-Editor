import { StringAttr } from '../../src/Extension/index.js';
import type {
  AttributeHandler,
  ShapeView,
  ModelView,
  ChangeBuilder,
} from '../../src/Extension/index.js';
export class BoxAttributes implements AttributeHandler {
  readonly name = 'box-attributes';
  handles(target: ShapeView, attribute: string): boolean {
    return target.kind === 'box' && (attribute === 'fill' || attribute === 'label');
  }
  prepare(
    target: ShapeView,
    attribute: string,
    value: string,
    document: ModelView,
    changes: ChangeBuilder,
  ): void {
    const id = `${target.id}-${attribute === 'fill' ? 'rect' : 'label'}`;
    document.find(id);
    changes.set(id, [new StringAttr(attribute === 'fill' ? 'fill' : 'text', value)]);
  }
}
