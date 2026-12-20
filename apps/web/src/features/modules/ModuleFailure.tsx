"use client";

import { Disclosure } from "@mosaic/ui/components/disclosure";
import { useTranslations } from "next-intl";

/** Why a package stopped working, its own words folded under the details */
export function ModuleFailure({ error }: { error: string }) {
  const t = useTranslations("modules");
  return (
    <div role="alert" className="bg-surface-warm rounded-small flex flex-col gap-1 p-3 text-sm">
      <p className="font-medium">{t("failed")}</p>
      <p className="text-muted-foreground">{t("failedHint")}</p>
      <Disclosure title={t("details")} className="text-xs" titleClassName="text-accent-text">
        <pre className="font-mono break-words whitespace-pre-wrap">{error}</pre>
      </Disclosure>
    </div>
  );
}
