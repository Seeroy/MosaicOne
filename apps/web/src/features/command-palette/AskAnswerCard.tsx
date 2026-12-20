"use client";

import type { SearchAnswer } from "@mosaic/api-client";
import { ArrowRight } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";

export function AskAnswerCard({
  answer,
  onOpen,
}: {
  answer: NonNullable<SearchAnswer["answer"]>;
  onOpen: (path: string) => void;
}) {
  const t = useTranslations("palette.ask");
  const locale = useLocale();
  const cost = answer.costRub?.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm leading-relaxed whitespace-pre-line">{answer.text}</p>
      {answer.links.length > 0 && (
        <ol className="flex flex-col gap-1">
          {answer.links.map((link) => (
            <li key={link.ref}>
              <button
                type="button"
                onClick={() => onOpen(link.path)}
                className="rounded-control bg-surface-warm hover:bg-accent-soft hover:text-accent-text focus-visible:ring-ring flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2"
              >
                <span className="text-meta font-mono text-xs">[{link.ref}]</span>
                <span className="min-w-0 flex-1 truncate">{link.title}</span>
                <ArrowRight weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="text-meta font-mono text-[11px]">
        {cost === undefined ? t("costUnknown") : t("cost", { cost })}
      </p>
    </div>
  );
}
