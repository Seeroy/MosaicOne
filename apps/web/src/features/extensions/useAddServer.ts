import { addMcpServerMutation } from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRefreshExtensions } from "./useRefreshExtensions.ts";

/** The dialog closes at once, the card shows the first check */
export function useAddServer(onAdded: () => void) {
  const t = useTranslations("extensions.add");
  const refresh = useRefreshExtensions();
  return useMutation({
    ...addMcpServerMutation(),
    meta: { success: t("serverAdded"), error: false },
    onSuccess: async () => {
      await refresh();
      onAdded();
    },
  });
}
