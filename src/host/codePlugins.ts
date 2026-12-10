import { PluginLoader } from "./PluginLoader";

import stats from "../../plugins/stats/index";
import statsManifest from "../../plugins/stats/package.json";
import dir from "../../plugins/dir/index";
import dirManifest from "../../plugins/dir/package.json";

export function installCodePlugins(loader: PluginLoader): void {
  loader.install(statsManifest, stats);
  loader.install(dirManifest, dir);
}
