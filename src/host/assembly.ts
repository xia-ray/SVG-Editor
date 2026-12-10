import base from "../../plugins/base/index";
import manifest from "../../plugins/base/package.json";
import { Registry } from "../api/Registry";
import { Editor } from "../commands/Editor";
import { SvgFiles } from "../io/SvgFiles";
import { SvgCodec } from "../io/SvgCodec";
import { PluginLoader } from "./PluginLoader";
import { installCodePlugins } from "./codePlugins";

export function baseRegistry(): Registry {
  const registry = new Registry();
  registry.install(manifest, base);
  return registry;
}

export function createEditor(config?: string, report: (message: string) => void = console.log, baseOnly = false): Editor {
  const registry = baseRegistry();
  const loader = new PluginLoader(registry, report);
  if (config !== undefined) loader.load(config);
  else if (!baseOnly) installCodePlugins(loader);
  return new Editor(registry, new SvgFiles(new SvgCodec(registry)));
}
