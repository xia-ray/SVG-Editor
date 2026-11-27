import type { Command } from './Command.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { AttributeHandler } from './AttributeHandler.js';
import type { TreeDecorator } from './TreeDecorator.js';
import type { DocumentEvent } from './ModelView.js';
import type { DirectoryReader } from './DirectoryReader.js';

export interface Contributions {
  readonly commands?: readonly string[];
  readonly shapes?: readonly string[];
  readonly attributes?: readonly string[];
  readonly decorators?: readonly string[];
}
export interface PluginManifest {
  readonly name: string;
  readonly contributes?: Contributions;
}
export interface PluginContext {
  registerCommand(command: Command): void;
  registerShape(provider: ShapeProvider): void;
  registerAttribute(handler: AttributeHandler): void;
  registerDecorator(decorator: TreeDecorator): void;
  observe(listener: (event: DocumentEvent) => void): void;
  readonly directory: DirectoryReader;
  readonly cwd: string;
}
export interface Plugin {
  activate(context: PluginContext, options?: unknown): void | Promise<void>;
}
