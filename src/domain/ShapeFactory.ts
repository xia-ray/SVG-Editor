import { Rect } from './Rect.js';
import { Circle } from './Circle.js';
import { Ellipse } from './Ellipse.js';
import { Line } from './Line.js';
import { Text } from './Text.js';
import { Group } from './Group.js';
import { SvgShape } from './SvgShape.js';
import { XmlElement } from './XmlElement.js';
import { Values } from './Values.js';

interface ShapeDefinition {
  keys: readonly string[];
  construct: (id: string, geometry: Record<string, number>, content: string) => SvgShape;
  style?: string;
  text?: boolean;
}
export class ShapeFactory {
  // The sole shape-name dispatch point; pending registry/provider refactoring.
  private readonly definitions: ReadonlyMap<string, ShapeDefinition> = new Map([
    ['rect', { keys: ['x', 'y', 'width', 'height'], construct: (id, g) => new Rect(id, g), style: 'fill' }],
    ['circle', { keys: ['cx', 'cy', 'r'], construct: (id, g) => new Circle(id, g), style: 'fill' }],
    ['ellipse', { keys: ['cx', 'cy', 'rx', 'ry'], construct: (id, g) => new Ellipse(id, g), style: 'fill' }],
    ['line', { keys: ['x1', 'y1', 'x2', 'y2'], construct: (id, g) => new Line(id, g), style: 'stroke' }],
    ['text', { keys: ['x', 'y'], construct: (id, g, text) => new Text(id, g, text), text: true }],
    ['g', { keys: [], construct: id => new Group(id) }],
  ]);
  private definition(type: string): ShapeDefinition {
    const definition = this.definitions.get(type);
    if (!definition) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return definition;
  }
  create(type: string, id: string, params: readonly string[]): SvgShape {
    const definition = this.definition(type);
    const required = definition.keys.length + (definition.text ? 1 : 0);
    if (params.length < required || params.length > required + (definition.style ? 1 : 0)) throw new Error(`invalid parameters for ${type}`);
    const geometry = Object.fromEntries(definition.keys.map((key, i) => [key, Values.number(params[i]!, key)]));
    const shape = definition.construct(id, geometry, definition.text ? params[definition.keys.length]! : '');
    if (definition.style && params[required] !== undefined) shape.setAttribute(definition.style, params[required]!);
    return shape;
  }
  fromSvgElement(element: XmlElement): SvgShape {
    const definition = this.definition(element.name); const attrs = element.attributes();
    const geometry = Object.fromEntries(definition.keys.map(key => [key, Values.number(attrs[key] ?? '0', key)]));
    const shape = definition.construct(attrs.id!, geometry, element.text());
    for (const [name, value] of Object.entries(attrs)) if (name !== 'id' && !definition.keys.includes(name)) shape.importAttribute(name, value);
    return shape;
  }
}
