import { builtinShapes } from '../Graph/BuiltinShapes.js';
import { registerBuiltinCommands } from './BuiltinCommands.js';
import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
export function createBuiltinRegistry(report?: (message: string) => void): ExtensionRegistry {
  const registry = builtinShapes(report);
  registerBuiltinCommands(registry);
  return registry;
}
