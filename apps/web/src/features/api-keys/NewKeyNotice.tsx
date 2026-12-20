"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { EyeSlash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { CopyButton } from "@/shared/copy/CopyButton";

export function NewKeyNotice({ secret, onHide }: { secret: string; onHide: () => void }) {
  const t = useTranslations("apiKeys");
  return (
    <div role="status" className="bg-accent-soft rounded-card flex flex-col gap-2 p-4">
      <p className="text-sm font-medium">{t("once")}</p>
      <div className="flex items-center gap-2">
        <code className="bg-surface-warm rounded-small min-w-0 flex-1 truncate px-3 py-2 font-mono text-xs">
          {secret}
        </code>
        <CopyButton text={secret} />
        <Button variant="ghost" size="sm" onClick={onHide}>
          <EyeSlash weight="bold" aria-hidden="true" />
          {t("hide")}
        </Button>
      </div>
    </div>
  );
}
