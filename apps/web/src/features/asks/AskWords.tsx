"use client";

import type { Ask } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { Microphone, PaperPlaneTilt, Stop } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDictation } from "@/features/chat/useDictation";
import type { AsksState } from "./useAsks";

/** Sending writes nothing, a model turns the words into a card */
export function AskWords({ ask, state }: { ask: Ask; state: AsksState }) {
  const t = useTranslations("asks");
  const chat = useTranslations("chat.voice");
  const [text, setText] = useState("");
  const voice = useDictation((heard) =>
    setText((current) => (current.trim() === "" ? heard : `${current.trimEnd()} ${heard}`)),
  );
  const label = ask.status === "ready" ? t("correct") : t("words");
  const send = async (): Promise<void> => {
    if (await state.answer(ask.id, text.trim())) setText("");
  };
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <Textarea
        rows={2}
        value={text}
        maxLength={8000}
        placeholder={label}
        aria-label={label}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex justify-end gap-1.5">
        {voice.available && (
          <Button
            variant={voice.state === "recording" ? "primary" : "ghost"}
            size="icon-sm"
            loading={voice.state === "transcribing"}
            aria-pressed={voice.state === "recording"}
            aria-label={voice.state === "recording" ? chat("stop") : chat("start")}
            title={voice.state === "recording" ? chat("stop") : chat("start")}
            onClick={voice.toggle}
          >
            {voice.state === "recording" ? <Stop weight="fill" /> : <Microphone />}
          </Button>
        )}
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          loading={state.busy === ask.id}
          disabled={text.trim() === "" || voice.state !== "idle"}
        >
          <PaperPlaneTilt weight="duotone" aria-hidden="true" />
          {t("send")}
        </Button>
      </div>
      {voice.problem !== null && (
        <p className="text-destructive text-xs" role="alert">
          {voice.problem}
        </p>
      )}
    </form>
  );
}
