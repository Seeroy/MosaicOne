"use client";

import type { ManagedAccount } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { useTranslations } from "next-intl";

/** Codes and counts alone: what failed is the person's business */
export function AccountErrors({ errors }: { errors: ManagedAccount["errors"] }) {
  const t = useTranslations("users.accounts.errors");
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-meta text-xs">{t("title")}</p>
      {errors.length === 0 ? (
        <p className="text-muted-foreground text-xs">{t("none")}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {errors.map((error) => (
            <li key={error.code}>
              <Badge variant="outline" className="font-mono">
                {error.code} × {error.count}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
