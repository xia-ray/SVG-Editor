import type { ShapeConfig } from './ShapeConfig.js';
import type { SvgShape } from './Shape/SvgShape.js';
import type { XmlElement } from './XmlElement.js';
import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
/** Compatibility primitive factory; composite creation uses registry.create. */
export function createShape(
  id: string,
  config: ShapeConfig,
  registry: ExtensionRegistry,
): SvgShape {
  return registry.create(id, config).shape;
}
export function shapeFromSvgElement(element: XmlElement, registry: ExtensionRegistry): SvgShape {
  const kind = element.attributes()['data-kind'];
  const matches = kind
    ? registry.values('shapes').filter((provider) => provider.marker === kind)
    : [];
  if (matches.length > 1) throw new Error(`ambiguous SVG provider: ${kind}`);
  const provider = matches[0] ?? registry.shape(element.name);
  return provider.read(element);
}
