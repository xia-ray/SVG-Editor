import type { Plugin, PluginManifest, PluginContext } from '../Extension/Plugin.js';
import type { ContributionTypes, Category } from '../Extension/ExtensionRegistry.js';
import { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import type { DocumentEvent } from '../Extension/ModelView.js';
import type { DirectoryReader } from '../Extension/DirectoryReader.js';

/** The common activation/validation path for explicit imports and config loading. */
export class PluginHost {
  private readonly subscriptions: (() => void)[] = [];
  constructor(
    readonly registry: ExtensionRegistry,
    private readonly directory: DirectoryReader,
    private readonly cwd: string,
    private readonly report: (message: string) => void,
  ) {}
  async load(plugin: Plugin, manifest: PluginManifest, options?: unknown): Promise<boolean> {
    const staged = new ExtensionRegistry();
    const entries: { category: Category; value: ContributionTypes[Category] }[] = [];
    const listeners: ((event: DocumentEvent) => void)[] = [];
    let open = true;
    const checkOpen = (): void => {
      if (!open) throw new Error('plugin registration is closed');
    };
    const register = <K extends Category>(category: K, value: ContributionTypes[K]): void => {
      checkOpen();
      this.registry.validate(category, value);
      staged.register(category, value);
      entries.push({ category, value });
    };
    const context: PluginContext = Object.freeze({
      registerCommand: (value: ContributionTypes['commands']) => register('commands', value),
      registerShape: (value: ContributionTypes['shapes']) => register('shapes', value),
      registerAttribute: (value: ContributionTypes['attributes']) => register('attributes', value),
      registerDecorator: (value: ContributionTypes['decorators']) => register('decorators', value),
      observe: (listener: (event: DocumentEvent) => void) => {
        checkOpen();
        listeners.push(listener);
      },
      directory: this.directory,
      cwd: this.cwd,
    });
    try {
      if (
        !manifest ||
        typeof manifest.name !== 'string' ||
        !manifest.name ||
        (manifest.contributes !== undefined &&
          (!manifest.contributes ||
            typeof manifest.contributes !== 'object' ||
            Array.isArray(manifest.contributes) ||
            Object.keys(manifest.contributes).some(
              (key) => !['commands', 'shapes', 'attributes', 'decorators'].includes(key),
            )))
      )
        throw new Error('invalid plugin manifest');
      if (!plugin || typeof plugin.activate !== 'function')
        throw new Error('invalid plugin export');
      await plugin.activate(context, options);
      open = false;
      const categories: Category[] = ['shapes', 'commands', 'decorators', 'attributes'];
      const declared: Record<string, string[]> = {};
      const registered: Record<string, string[]> = {};
      for (const category of categories) {
        const names = manifest.contributes?.[category] ?? [];
        if (
          !Array.isArray(names) ||
          names.some((name) => typeof name !== 'string') ||
          new Set(names).size !== names.length
        )
          throw new Error('invalid plugin manifest');
        declared[category] = [...names].sort();
        registered[category] = staged
          .values(category)
          .map((entry) => entry.name)
          .sort();
      }
      if (JSON.stringify(declared) !== JSON.stringify(registered)) {
        this.report(
          `error: plugin manifest mismatch: ${manifest.name} (declared: ${JSON.stringify(declared)}, registered: ${JSON.stringify(registered)})`,
        );
        return false;
      }
      // Recheck before publishing, including activations started concurrently by a caller.
      entries.forEach(({ category, value }) => this.registry.validate(category, value));
      entries.forEach(({ category, value }) => this.registry.register(category, value));
      listeners.forEach((listener) => this.subscriptions.push(this.registry.observe(listener)));
      return true;
    } catch (error) {
      const reason = (error instanceof Error ? error.message : String(error)).replace(
        /[\r\n]+/g,
        ' ',
      );
      this.report(
        reason.startsWith('duplicate registration:')
          ? `error: ${reason}`
          : `error: plugin failed to activate: ${manifest.name} (${reason})`,
      );
      return false;
    } finally {
      open = false;
    }
  }
  dispose(): void {
    this.subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
  }
}
