import { useMemo } from "react";
import { translatorOf } from "../translator.ts";
import type { Translate } from "../view.ts";
import { useHost } from "./host-context.ts";
import type { ModuleHost, ModuleToast } from "./host-types.ts";

/** `t("today.title", { n: 3 })` over the module's own `locales`: no other module's keys can be reached */
export function useT(): Translate {
  const { messages } = useHost();
  return useMemo(() => translatorOf(messages), [messages]);
}

export const useLocale = (): string => useHost().locale;

/** goes to a screen of the app, such as `/m/<slug>` or `/calendar` */
export const useNavigate = (): ModuleHost["navigate"] => useHost().navigate;

export const useToast = (): ModuleToast => useHost().toast;
