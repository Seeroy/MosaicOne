import type { Messages } from "@mosaic/i18n";

declare module "next-intl" {
  interface AppConfig {
    Messages: Messages;
  }
}
