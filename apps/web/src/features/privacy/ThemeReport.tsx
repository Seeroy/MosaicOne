"use client";

import { getPrivacyOptions, getPrivacyQueryKey, setPrivacyThemeMutation } from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useEffect } from "react";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";

/** For statistics only, and only while the owner sends them */
export function ThemeReport() {
  const queryClient = useQueryClient();
  const { resolvedTheme } = useTheme();
  const administrator = useIsAdministrator();
  const privacy = useQuery({ ...getPrivacyOptions(), enabled: administrator === true });
  const { mutate } = useMutation({
    ...setPrivacyThemeMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getPrivacyQueryKey() }),
  });
  const wanted =
    privacy.data?.send === true &&
    !privacy.data.locked &&
    (resolvedTheme === "dark" || resolvedTheme === "light") &&
    privacy.data.theme !== resolvedTheme
      ? resolvedTheme
      : null;

  useEffect(() => {
    if (wanted) mutate({ body: { theme: wanted } });
  }, [wanted, mutate]);

  return null;
}
