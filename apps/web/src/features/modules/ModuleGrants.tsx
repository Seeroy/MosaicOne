"use client";

import { type ModulePackage, revokeModulePermissionMutation } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Check, CheckCircle, Key, Paperclip, Stack, Trash } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useRefreshModules } from "./useModulePackages";
import { GrantDialog } from "./GrantDialog";
import type { Grant } from "./module-grant.ts";

const ICONS = {
  artifacts: Stack,
  attachments: Paperclip,
  aiProvider: Key,
} as const satisfies Record<Grant["id"], unknown>;

/** Granted only with a code, revoked at once */
export function ModuleGrants({ module }: { module: ModulePackage }) {
  const t = useTranslations("modules.grants");
  const format = useFormatter();
  const refresh = useRefreshModules();
  const [asking, setAsking] = useState<Grant | null>(null);
  const revoke = useMutation({
    ...revokeModulePermissionMutation(),
    onSuccess: refresh,
    meta: { success: t("revoked"), error: false },
  });

  if (module.grants.length === 0) return null;

  return (
    <section
      aria-label={t("title")}
      className="bg-surface-warm rounded-control flex flex-col gap-3 p-3"
    >
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-medium">{t("title")}</h3>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {module.grants.map((grant) => {
          const Icon = ICONS[grant.id];
          return (
            <li key={grant.id} className="flex flex-wrap items-center gap-3">
              <Icon weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium">{t(`kinds.${grant.id}.name`)}</span>
                <span className="text-muted-foreground text-xs">
                  {grant.grantedAt === null
                    ? t("notGranted")
                    : t("grantedAt", {
                        date: format.dateTime(new Date(grant.grantedAt), {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }),
                      })}
                </span>
              </div>
              {grant.grantedAt === null ? (
                <Button variant="primary" size="sm" onClick={() => setAsking(grant)}>
                  <Check weight="bold" aria-hidden="true" />
                  {t("allow")}
                </Button>
              ) : (
                <>
                  <Badge variant="secondary">
                    <CheckCircle weight="duotone" aria-hidden="true" />
                    {t("allowed")}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={revoke.isPending}
                    onClick={() => revoke.mutate({ path: { slug: module.slug, grant: grant.id } })}
                  >
                    <Trash weight="bold" aria-hidden="true" />
                    {t("revoke")}
                  </Button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <FailureNotice error={revoke.error} />
      <GrantDialog module={module} grant={asking} onClose={() => setAsking(null)} />
    </section>
  );
}
