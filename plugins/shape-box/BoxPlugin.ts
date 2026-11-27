import type { Plugin, PluginContext } from '../../src/Extension/index.js';
import { BoxProvider } from './BoxProvider.js';
import { BoxAttributes } from './BoxAttributes.js';
import { BoxTypeLabel } from './BoxTypeLabel.js';
export class BoxPlugin implements Plugin {
  activate(context: PluginContext, options?: unknown): void {
    let fill: string | undefined;
    if (options !== undefined) {
      if (
        !options ||
        typeof options !== 'object' ||
        !('fill' in options) ||
        typeof options.fill !== 'string'
      )
        throw new Error('box options must contain a string fill');
      fill = options.fill;
    }
    context.registerShape(new BoxProvider(fill));
    context.registerAttribute(new BoxAttributes());
    context.registerDecorator(new BoxTypeLabel());
  }
}
