import { RequestContext } from "@mosaic/core";
import type { SettingsReader } from "@mosaic/module-runtime";

export const settingsReader = (): SettingsReader => ({
  userId: RequestContext.userId(),
  administrator: RequestContext.current()?.administrator === true,
});
