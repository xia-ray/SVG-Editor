import { PluginContext } from "../../src/api";
import { ModifiedStar } from "./ModifiedStar";
export default { activate(ctx: PluginContext): void { ctx.register("decorators", new ModifiedStar()); } };
