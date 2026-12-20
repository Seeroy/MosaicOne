"use client";

import type { AnswerQuestionBody } from "@mosaic/api-client";
import { Check, SkipForward } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PreviewView } from "../events.ts";
import { CardShell } from "@mosaic/ui/components/chat/card-shell";

type Question = Extract<PreviewView, { kind: "question" }>;

export function QuestionCard({
  question,
  busy,
  onAnswer,
  onSkip,
}: {
  question: Question;
  busy: boolean;
  onAnswer: (answer: AnswerQuestionBody) => void;
  onSkip: () => void;
}) {
  const t = useTranslations("chat.question");
  const [chosen, setChosen] = useState<string[]>([]);
  const [custom, setCustom] = useState("");

  const toggle = (option: string): void => {
    setCustom("");
    setChosen((current) =>
      question.multiple
        ? current.includes(option)
          ? current.filter((item) => item !== option)
          : [...current, option]
        : [option],
    );
  };
  const text = custom.trim();
  const ready = text !== "" || chosen.length > 0;

  return (
    <CardShell overline={t("overline")}>
      <p className="text-[15px] leading-relaxed font-medium">{question.question}</p>
      {question.multiple && <p className="text-muted-foreground text-xs">{t("multiple")}</p>}
      <div className="flex flex-wrap gap-2" role="group" aria-label={question.question}>
        {question.options.map((option) => {
          const on = chosen.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(option)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11",
                on
                  ? "border-primary bg-accent-soft text-accent-text"
                  : "border-border bg-surface-warm hover:border-border-strong",
              )}
            >
              {option}
            </button>
          );
        })}
      </div>
      {question.allowCustom && (
        <Input
          value={custom}
          placeholder={t("custom")}
          aria-label={t("custom")}
          onChange={(event) => {
            setCustom(event.target.value);
            setChosen([]);
          }}
        />
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="primary"
          loading={busy}
          disabled={!ready}
          onClick={() => onAnswer(text !== "" ? { text } : { choices: chosen })}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("answer")}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={onSkip}>
          <SkipForward weight="bold" aria-hidden="true" />
          {t("skip")}
        </Button>
      </div>
    </CardShell>
  );
}
