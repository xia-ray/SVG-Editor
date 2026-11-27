import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createBuiltinRegistry } from './Command/createBuiltinRegistry.js';
import { PluginHost } from './Plugin/PluginHost.js';
import { PluginLoader } from './Plugin/PluginLoader.js';
import { NodeDirectoryReader } from './Plugin/NodeDirectoryReader.js';
import type { DirectoryReader } from './Extension/DirectoryReader.js';
import type { PluginManifest } from './Extension/Plugin.js';

export interface AssemblyOptions {
  readonly config?: string;
  readonly builtinsOnly?: boolean;
  readonly directory?: DirectoryReader;
  readonly cwd?: string;
}
/** Only this composition root enumerates optional packages. Both modes use PluginHost. */
export async function assemble(report: (message: string) => void, options: AssemblyOptions = {}) {
  const registry = createBuiltinRegistry(report);
  const host = new PluginHost(
    registry,
    options.directory ?? new NodeDirectoryReader(),
    options.cwd ?? process.cwd(),
    report,
  );
  if (!options.builtinsOnly) {
    if (options.config) await new PluginLoader(host, report).loadConfig(options.config);
    else {
      const [{ default: stats }, { default: dir }, { default: box }, { default: star }] =
        await Promise.all([
          import('../plugins/stats/index.js'),
          import('../plugins/dir/index.js'),
          import('../plugins/shape-box/index.js'),
          import('../plugins/modified-star/index.js'),
        ]);
      const plugins = [
        [stats, new URL('../plugins/stats/package.json', import.meta.url)],
        [dir, new URL('../plugins/dir/package.json', import.meta.url)],
        [box, new URL('../plugins/shape-box/package.json', import.meta.url)],
        [star, new URL('../plugins/modified-star/package.json', import.meta.url)],
      ] as const;
      for (const [plugin, url] of plugins) {
        const manifest = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as PluginManifest;
        await host.load(plugin, manifest);
      }
    }
  }
  return { registry, host };
}
