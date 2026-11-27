import type { Plugin, PluginContext } from '../../src/Extension/index.js';
import { DirCommand } from './DirCommand.js';
export class DirPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerCommand(new DirCommand(context.directory, context.cwd));
  }
}
