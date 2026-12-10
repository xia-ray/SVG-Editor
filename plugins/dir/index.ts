import { PluginContext } from "../../src/api";
import { Dir } from "./Dir";
import { NodeDirectory } from "./NodeDirectory";
export default { activate(ctx: PluginContext): void { ctx.register("commands", new Dir(new NodeDirectory())); } };
