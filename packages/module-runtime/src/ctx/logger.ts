import type { Logger } from "@mosaic/sdk";
import type { CoreLink } from "../capabilities.ts";

/** falls back to stderr when there is no core to reach, so the line is not lost */
export const moduleLogger = (slug: string, link: CoreLink | undefined): Logger => {
  const write =
    (level: "info" | "warn" | "error") => (message: string, fields?: Record<string, unknown>) => {
      const fallback = (): void => {
        console.error(JSON.stringify({ level, moduleId: slug, message, ...fields }));
      };
      if (!link) return fallback();
      let plain: unknown;
      try {
        // errors, dates and the like become what JSON makes of them before they cross to the core
        plain = fields === undefined ? undefined : JSON.parse(JSON.stringify(fields));
      } catch {
        plain = undefined;
      }
      link
        .call("log.write", { level, message, ...(plain !== undefined && { fields: plain }) })
        .catch(fallback);
    };
  return { info: write("info"), warn: write("warn"), error: write("error") };
};
