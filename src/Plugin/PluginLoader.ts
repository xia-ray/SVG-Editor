import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import type { Plugin, PluginManifest } from '../Extension/Plugin.js';
import type { PluginHost } from './PluginHost.js';

interface ConfigEntry {
  module: string;
  enabled?: boolean;
  options?: unknown;
}
/** Generic host-side loader; optional plugin names are never enumerated here. */
export class PluginLoader {
  constructor(
    private readonly host: PluginHost,
    private readonly report: (message: string) => void,
  ) {}
  async loadConfig(path: string): Promise<void> {
    let entries: ConfigEntry[];
    try {
      const config: unknown = JSON.parse(readFileSync(path, 'utf8'));
      if (
        !config ||
        typeof config !== 'object' ||
        !('plugins' in config) ||
        !Array.isArray(config.plugins)
      )
        throw new Error();
      if (
        config.plugins.some(
          (entry: unknown) =>
            !entry ||
            typeof entry !== 'object' ||
            !('module' in entry) ||
            typeof entry.module !== 'string' ||
            !entry.module.trim() ||
            ('enabled' in entry && typeof entry.enabled !== 'boolean'),
        )
      )
        throw new Error();
      entries = config.plugins;
    } catch {
      this.report('error: invalid plugin config');
      return;
    }
    for (const entry of entries) {
      if (entry.enabled === false) continue;
      await this.load(entry, dirname(resolve(path)));
    }
  }
  private async load(entry: ConfigEntry, directory: string): Promise<void> {
    const require = createRequire(join(directory, '__plugin_resolver__.cjs'));
    let file: string;
    try {
      file = require.resolve(entry.module);
    } catch {
      this.report(`error: plugin not found: ${entry.module}`);
      return;
    }
    let name = entry.module;
    try {
      let packageDirectory = dirname(file);
      while (!existsSync(join(packageDirectory, 'package.json'))) {
        const parent = dirname(packageDirectory);
        if (parent === packageDirectory) throw new Error('plugin manifest not found');
        packageDirectory = parent;
      }
      const manifest = JSON.parse(
        readFileSync(join(packageDirectory, 'package.json'), 'utf8'),
      ) as PluginManifest;
      if (typeof manifest.name !== 'string' || !manifest.name)
        throw new Error('invalid plugin manifest');
      name = manifest.name;
      const module = (await import(pathToFileURL(file).href)) as {
        default?: Plugin | (new () => Plugin);
      };
      if (!module.default) {
        this.report(`error: plugin has no default export: ${entry.module}`);
        return;
      }
      const plugin = typeof module.default === 'function' ? new module.default() : module.default;
      await this.host.load(plugin, manifest, entry.options);
    } catch (error) {
      const reason = (error instanceof Error ? error.message : String(error)).replace(
        /[\r\n]+/g,
        ' ',
      );
      this.report(`error: plugin failed to activate: ${name} (${reason})`);
    }
  }
}
