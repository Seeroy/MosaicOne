"use client";

import type { Ask } from "@mosaic/api-client";
import { Button, buttonVariants } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ArrowRight, BellSlash, ChatCircleDots, Check, Lightbulb, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { appPathOf } from "@/shared/telegram/paths.ts";
import { AskChoices } from "./AskChoices";
import { AskForms } from "./AskForms";
import { AskReview } from "./AskReview";
import { AskWords } from "./AskWords";
import type { AsksState } from "./useAsks";

export function AskCard({ ask, state }: { ask: Ask; state: AsksState }) {
  const t = useTranslations("asks");
  const locale = useLanguage();
  const busy = state.busy === ask.id;
  const problem = state.problem?.id === ask.id ? state.problem.problem : null;
  const Icon = ask.kind === "hint" ? Lightbulb : ChatCircleDots;
  const link = appPathOf(ask.link);
  const never = ask.kind === "hint" ? t("noHints") : t("never");
  return (
    <Card className="gap-3 p-4">
      <header className="flex items-start gap-3">
        <Icon weight="duotone" className="text-accent-text size-6 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] leading-snug font-semibold break-words">{ask.title}</h3>
          {ask.module && <p className="text-muted-foreground text-xs">{ask.module.name[locale]}</p>}
        </div>
      </header>
      {ask.body !== "" && ask.status !== "ready" && (
        <p className="text-muted-foreground text-sm whitespace-pre-line">{ask.body}</p>
      )}
      {ask.error !== null && <ProblemNotice problem={{ code: ask.error }} />}
      {ask.status === "working" && (
        <p className="text-accent-text text-sm" role="status">
          {t("sorting")}
        </p>
      )}
      {ask.status === "ready" && <AskReview ask={ask} state={state} />}
      {ask.status === "open" && ask.answer && (
        <AskChoices ask={ask} answer={ask.answer} state={state} />
      )}
      {(ask.status === "open" || ask.status === "ready") && ask.forms.length > 0 && (
        <AskForms ask={ask} state={state} />
      )}
      {(ask.status === "open" || ask.status === "ready") && ask.typed && (
        <AskWords ask={ask} state={state} />
      )}
      {problem && <ProblemNotice problem={problem} />}
      {ask.status === "open" && (
        <div className="flex flex-wrap gap-1.5">
          {ask.acceptable && (
            <Button
              size="sm"
              variant="primary"
              loading={busy}
              onClick={() => void state.decide(ask.id, "yes")}
            >
              <Check weight="bold" aria-hidden="true" />
              {t("yes")}
            </Button>
          )}
          {link !== null && (
            <Link href={link} className={buttonVariants({ variant: "primary", size: "sm" })}>
              {t("open")}
              <ArrowRight weight="bold" aria-hidden="true" />
            </Link>
          )}
          {ask.kind === "hint" ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void state.decide(ask.id, "yes")}
            >
              <Check weight="bold" aria-hidden="true" />
              {t("understood")}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void state.decide(ask.id, "no")}
            >
              <X weight="bold" aria-hidden="true" />
              {ask.kind === "evening" ? t("notToday") : t("no")}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => void state.decide(ask.id, "never")}
          >
            <BellSlash weight="duotone" aria-hidden="true" />
            {never}
          </Button>
        </div>
      )}
    </Card>
  );
}
