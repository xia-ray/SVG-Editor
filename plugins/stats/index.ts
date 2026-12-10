import { PluginContext } from "../../src/api";
import { Stats } from "./Stats";
export default { activate(ctx: PluginContext): void { ctx.register("commands", new Stats()); } };
