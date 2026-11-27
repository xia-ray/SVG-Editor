import type { Plugin, PluginContext } from '../../src/Extension/index.js';
import { ModifiedStar } from './ModifiedStar.js';
export class ModifiedStarPlugin implements Plugin {
  activate(context: PluginContext): void {
    const decorator = new ModifiedStar();
    context.registerDecorator(decorator);
    context.observe((event) => decorator.update(event));
  }
}
