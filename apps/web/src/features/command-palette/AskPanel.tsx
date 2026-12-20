"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { CircleNotch, Sparkle, X } from "@phosphor-icons/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { AskAnswerCard } from "./AskAnswerCard";
import { AskConsent } from "./AskConsent";
import type { Ask } from "./useAsk.ts";

export function AskPanel({
  ask,
  onOpen,
  onLeave,
}: {
  ask: Ask;
  onOpen: (path: string) => void;
  onLeave: () => void;
}) {
  const t = useTranslations("palette.ask");
  const { view } = ask;
  if (!ask.possible) return null;
  return (
    <section
      aria-label={t("title")}
      className="border-border flex max-h-64 flex-col gap-2.5 overflow-y-auto border-b px-4 py-2.5"
    >
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          onClick={ask.ask}
          loading={view.kind === "waiting"}
          disabled={view.kind === "waiting" || view.kind === "consent"}
        >
          <Sparkle weight="duotone" className="text-accent-text" aria-hidden="true" />
          {t("button")}
        </Button>
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">{t("hint")}</span>
        <kbd className="text-muted-foreground font-mono text-[11px] pointer-coarse:hidden">⌘↵</kbd>
      </div>
      <div aria-live="polite" className="empty:hidden">
        {view.kind === "waiting" && (
          <p className="text-muted-foreground flex items-center gap-2 text-sm">
            <CircleNotch
              weight="bold"
              className="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span className="flex-1">{t("waiting")}</span>
            {ask.cancellable && (
              <Button size="sm" variant="ghost" onClick={ask.cancel}>
                <X weight="bold" aria-hidden="true" />
                {t("cancel")}
              </Button>
            )}
          </p>
        )}
        {view.kind === "answer" && <AskAnswerCard answer={view.answer} onOpen={onOpen} />}
        {view.kind === "consent" && <AskConsent prompt={view.prompt} />}
        {view.kind === "unavailable" && (
          <p className="text-muted-foreground text-sm">
            {t(`unavailable.${view.reason}`)}{" "}
            <Link
              href={view.reason === "disabled" ? "/settings/ai" : "/settings/models"}
              onClick={onLeave}
              className="text-accent-text underline"
            >
              {t("settings")}
            </Link>
          </p>
        )}
        {view.kind === "failed" && <ProblemNotice problem={view.problem} />}
      </div>
    </section>
  );
}
