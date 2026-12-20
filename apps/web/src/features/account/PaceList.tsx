"use client";

import type { AccountLimits } from "@mosaic/api-client";
import { useFormatter, useTranslations } from "next-intl";
import { LIMIT_FIELDS, PACE_KEYS } from "@/shared/rights/limit-fields.ts";

/** the limits nothing is counted up against on this screen: how large, how many at once, how often */
export function PaceList({ limits }: { limits: AccountLimits }) {
  const t = useTranslations("rights.limits");
  const format = useFormatter();
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {LIMIT_FIELDS.filter(({ key }) => PACE_KEYS.has(key)).map(({ key, icon: Glyph }) => (
        <div
          key={key}
          className="bg-surface-warm rounded-control flex items-center gap-3 px-3 py-2.5"
        >
          <Glyph weight="duotone" className="text-accent-text size-5 shrink-0" aria-hidden="true" />
          <dt className="min-w-0 flex-1 text-[13px] font-medium">{t(`${key}.title`)}</dt>
          <dd className="font-mono text-sm tabular-nums">{format.number(limits[key])}</dd>
        </div>
      ))}
    </dl>
  );
}
