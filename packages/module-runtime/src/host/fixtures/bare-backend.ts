import { defineBackend } from "@mosaic/sdk";
import { probeTool } from "./probe-backend.ts";

/** registers only the probe tool, so what its ctx may do depends on the manifest alone */
export default defineBackend({
  activate(ctx) {
    ctx.tools.register([probeTool(ctx)]);
  },
});
