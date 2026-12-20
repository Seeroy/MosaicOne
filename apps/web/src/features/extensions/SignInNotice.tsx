"use client";

import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { CheckCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** Result of the server sign-in redirect */
export function SignInNotice({ outcome }: { outcome: "done" | "failed" }) {
  const t = useTranslations("extensions.signIn");
  if (outcome === "failed") {
    return <ErrorNotice title={t("failed")} explanation={t("why")} hint={t("what")} />;
  }
  return (
    <p role="status" className="bg-accent-soft rounded-control flex items-center gap-2 p-3 text-sm">
      <CheckCircle weight="duotone" className="text-success size-5" aria-hidden="true" />
      {t("done")}
    </p>
  );
}
