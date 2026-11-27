import { RectConfig, TextConfig, GroupConfig, numberArgument } from '../../src/Extension/index.js';
import type {
  ShapeProvider,
  ShapeConfig,
  ShapeCreation,
  DetachedSubtree,
  XmlElement,
  SvgShape,
} from '../../src/Extension/index.js';
import { BoxConfig } from './BoxConfig.js';
import { BoxShape } from './BoxShape.js';
export class BoxProvider implements ShapeProvider {
  readonly name = 'box';
  readonly marker = 'box';
  readonly syntax = 'create box <id> <x> <y> <w> <h> "label" [in <containerId>]';
  constructor(private readonly fill = '#4a90d9') {}
  parse(params: readonly string[]): BoxConfig {
    if (params.length !== 5) throw new Error('invalid parameters for box');
    return new BoxConfig(
      {
        x: numberArgument(params[0]!),
        y: numberArgument(params[1]!),
        width: numberArgument(params[2]!),
        height: numberArgument(params[3]!),
      },
      params[4]!,
    ).resolved() as BoxConfig;
  }
  create(id: string, config: ShapeConfig, context: ShapeCreation): DetachedSubtree {
    const { x, y, width, height } = config.resolved().geometryValues();
    return {
      shape: new BoxShape(id),
      children: [
        context.create(`${id}-rect`, new RectConfig({ x, y, width, height, fill: this.fill })),
        context.create(
          `${id}-label`,
          new TextConfig({ x: x! + 20, y: y! + 35, text: config.text!.value }),
        ),
      ],
    };
  }
  read(element: XmlElement): SvgShape {
    if (element.name !== 'g') throw new Error('invalid box SVG tag');
    const attrs = element.attributes();
    const shape = new BoxShape(attrs.id!);
    // Preserve typed style state as well as unknown metadata for subsequent set/undo.
    shape.applyAttributes(
      new GroupConfig({
        fill: attrs.fill,
        stroke: attrs.stroke,
        strokeWidth:
          attrs['stroke-width'] === undefined ? undefined : numberArgument(attrs['stroke-width']),
      }).attributes(),
    );
    for (const [name, value] of Object.entries(attrs))
      if (!['id', 'fill', 'stroke', 'stroke-width'].includes(name))
        shape.importAttribute(name, value);
    return shape;
  }
}
