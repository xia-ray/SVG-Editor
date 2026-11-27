import type { ShapeConfig } from '../Graph/ShapeConfig.js';
import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
export { parseShapeAttr } from '../Graph/parseAttribute.js';
/** Provider owns its parameter schema; only typed configs enter actions. */
export function parseShapeConfig(
  type: string,
  params: readonly string[],
  registry: ExtensionRegistry,
): ShapeConfig {
  return registry.shape(type).parse(params);
}
