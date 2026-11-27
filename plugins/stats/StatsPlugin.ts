import type { Plugin, PluginContext } from '../../src/Extension/index.js';
import { StatsCommand } from './StatsCommand.js';
export class StatsPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerCommand(new StatsCommand());
  }
}
