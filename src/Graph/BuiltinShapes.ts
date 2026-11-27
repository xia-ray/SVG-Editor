import { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Rect } from './Shape/Rect.js';
import { Circle } from './Shape/Circle.js';
import { Ellipse } from './Shape/Ellipse.js';
import { Line } from './Shape/Line.js';
import { Text } from './Shape/Text.js';
import { Group } from './Shape/Group.js';
import { RectConfig } from './RectConfig.js';
import { CircleConfig } from './CircleConfig.js';
import { EllipseConfig } from './EllipseConfig.js';
import { LineConfig } from './LineConfig.js';
import { TextConfig } from './TextConfig.js';
import { GroupConfig } from './GroupConfig.js';

/** Baseline assembly only; the registry/factory never enumerate optional types. */
export function builtinShapes(report?: (message: string) => void): ExtensionRegistry {
  const registry = new ExtensionRegistry(report);
  const providers = [
    new BuiltinShapeProvider(
      new RectConfig(),
      'create rect <id> <x> <y> <w> <h> [fill] [in <containerId>]',
      'fill',
      (id, c) => new Rect(id, c as RectConfig),
    ),
    new BuiltinShapeProvider(
      new CircleConfig(),
      'create circle <id> <cx> <cy> <r> [fill] [in <containerId>]',
      'fill',
      (id, c) => new Circle(id, c as CircleConfig),
    ),
    new BuiltinShapeProvider(
      new EllipseConfig(),
      'create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]',
      'fill',
      (id, c) => new Ellipse(id, c as EllipseConfig),
    ),
    new BuiltinShapeProvider(
      new LineConfig(),
      'create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]',
      'stroke',
      (id, c) => new Line(id, c as LineConfig),
    ),
    new BuiltinShapeProvider(
      new TextConfig(),
      'create text <id> <x> <y> "content" [in <containerId>]',
      null,
      (id, c) => new Text(id, c as TextConfig),
    ),
    new BuiltinShapeProvider(
      new GroupConfig(),
      'create g <id> [in <containerId>]',
      null,
      (id, c) => new Group(id, c as GroupConfig),
    ),
  ];
  providers.forEach((provider) => registry.register('shapes', provider));
  return registry;
}
