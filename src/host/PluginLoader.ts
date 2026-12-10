import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { Registry } from "../api/Registry";
import { Manifest, Plugin } from "../api/contracts";

interface Entry { module: string; enabled?: boolean; options?: unknown; }

export class PluginLoader {
  constructor(private readonly registry: Registry, private readonly report: (message: string) => void) {}

  install(manifest: Manifest, plugin: Plugin, options?: unknown): void {
    try { this.registry.install(manifest, plugin, options); }
    catch (error) { this.error(error); }
  }

  private error(error: unknown): void {
    this.report("error: " + (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, " "));
  }

  load(file: string): void {
    let entries: Entry[];
    try {
      entries = JSON.parse(readFileSync(file, "utf8")).plugins;
      if (!Array.isArray(entries) || !entries.every(e => e && typeof e.module === "string" && e.module.trim() &&
          (e.enabled === undefined || typeof e.enabled === "boolean"))) throw new Error();
    } catch { this.error("invalid plugin config"); return; }
    const req = createRequire(resolve(file));
    for (const entry of entries) if (entry.enabled !== false) this.loadEntry(req, entry);
  }

  private loadEntry(req: NodeJS.Require, entry: Entry): void {
    const id = entry.module;
    let manifestFile: string | undefined;
    try { manifestFile = req.resolve(id + "/package.json"); } catch { /* Restricted package exports. */ }
    let main: string;
    try { main = req.resolve(id); }
    catch (error) {
      this.error(manifestFile ? "plugin failed to activate: " + id + " (" + (error as Error).message + ")" : "plugin not found: " + id);
      return;
    }
    let name = id;
    try {
      let directory = dirname(main);
      while (!manifestFile && dirname(directory) !== directory) {
        const candidate = join(directory, "package.json");
        if (existsSync(candidate)) manifestFile = candidate;
        directory = dirname(directory);
      }
      if (!manifestFile) throw new Error("missing package.json");
      const manifest: Manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
      name = manifest.name ?? id;
      const plugin = req(main)?.default;
      if (!plugin) { this.error("plugin has no default export: " + id); return; }
      this.install(manifest, plugin, entry.options);
    } catch (error) {
      this.error("plugin failed to activate: " + name + " (" + (error as Error).message + ")");
    }
  }
}
