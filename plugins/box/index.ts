import { PluginContext } from "../../src/api";
import { BoxProvider } from "./BoxProvider";
import { BoxAttributes } from "./BoxAttributes";
import { BoxLabel } from "./BoxLabel";

export default {
  activate(ctx: PluginContext): void {
    ctx.register("shapes", new BoxProvider());
    ctx.register("attributes", new BoxAttributes());
    ctx.register("decorators", new BoxLabel());
  },
};
