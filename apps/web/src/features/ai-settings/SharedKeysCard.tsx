"use client";

import { getAiSharedOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SharedSpend } from "@/shared/rights/SharedSpend";

/** The keys of the administrator offered to this account: what of them, and what is left of the cap */
export function SharedKeysCard() {
  const t = useTranslations("rights");
  const shared = useQuery(getAiSharedOptions());
  const data = shared.data;
  // the administrator pays the keys and has nothing offered to them
  if (data && data.monthlyRub === null) return null;

  return (
    <section
      aria-labelledby="shared-keys-title"
      className="bg-surface-solid rounded-card ring-border flex flex-col gap-4 p-5 shadow-sm ring-1"
    >
      <div className="flex flex-col gap-1">
        <h2 id="shared-keys-title" className="text-lg font-semibold">
          {t("shared.title")}
        </h2>
        <p className="text-muted-foreground text-[13px]">{t("shared.text")}</p>
      </div>
      <FailureNotice error={shared.error} />
      {data && data.offers.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("mine.noShared")}</p>
      )}
      {data && data.offers.length > 0 && (
        <>
          <ul className="flex flex-col gap-2">
            {data.offers.map((offer) => (
              <li
                key={`${offer.role} ${offer.providerId} ${offer.model}`}
                className="bg-surface-warm rounded-control flex flex-wrap items-center gap-2 px-3 py-2.5"
              >
                <Badge variant="secondary">{t(`role.${offer.role}`)}</Badge>
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{offer.model}</span>
                <span className="text-meta text-xs">{offer.providerName}</span>
              </li>
            ))}
          </ul>
          <SharedSpend spentRub={data.spentRub} capRub={data.monthlyRub ?? 0} />
        </>
      )}
    </section>
  );
}
