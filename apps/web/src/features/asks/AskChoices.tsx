"use client";

import type { Ask } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { AsksState } from "./useAsks";

export function AskChoices({
  ask,
  answer,
  state,
}: {
  ask: Ask;
  answer: NonNullable<Ask["answer"]>;
  state: AsksState;
}) {
  const t = useTranslations("asks");
  const [text, setText] = useState("");
  const busy = state.busy === ask.id;
  return (
    <div className="flex flex-col gap-2">
      {answer.choices.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {answer.choices.map((choice) => (
            <Button
              key={choice.value}
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void state.value(ask.id, choice.value)}
            >
              {choice.label}
            </Button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (text.trim() !== "") void state.value(ask.id, text.trim());
        }}
      >
        <Input
          type={answer.type === "date" ? "date" : "text"}
          {...(answer.type === "number" && { inputMode: "decimal" as const })}
          value={text}
          aria-label={ask.title}
          onChange={(event) => setText(event.target.value)}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" loading={busy} disabled={text.trim() === ""}>
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
      </form>
    </div>
  );
}
