"use client";

import { transcribeVoiceMutation } from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { toBase64 } from "@/shared/files/to-base64.ts";

export type Dictation = "idle" | "recording" | "transcribing";

/** The recording is not kept */
export function useDictation(onText: (text: string) => void) {
  const t = useTranslations("chat.voice");
  const [state, setState] = useState<Dictation>("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const transcribe = useMutation({ ...transcribeVoiceMutation(), meta: OWN_FEEDBACK });

  useEffect(() => {
    setAvailable(
      typeof MediaRecorder !== "undefined" && typeof navigator.mediaDevices !== "undefined",
    );
  }, []);

  const start = async (): Promise<void> => {
    setFailure(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const media = new MediaRecorder(stream);
      media.ondataavailable = (event): void => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      media.onstop = (): void => {
        for (const track of stream.getTracks()) track.stop();
        const blob = new Blob(chunks, { type: media.mimeType || "audio/webm" });
        setState("transcribing");
        void toBase64(blob)
          .then((contentBase64) =>
            transcribe.mutateAsync({
              body: {
                contentBase64,
                mime: blob.type,
                fileName: blob.type.includes("ogg") ? "voice.ogg" : "voice.webm",
              },
            }),
          )
          .then(({ text }) => onText(text))
          .catch((error: unknown) => setFailure(toProblem(error).code))
          .finally(() => setState("idle"));
      };
      recorder.current = media;
      media.start();
      setState("recording");
    } catch {
      setFailure("MIC_DENIED");
    }
  };

  const words = (code: string): string => {
    switch (code) {
      case "AI_NOT_CONFIGURED":
        return t("notSet");
      case "MIC_DENIED":
        return t("denied");
      case "VOICE_TOO_LONG":
        return t("tooLong");
      case "VOICE_FORMAT_UNSUPPORTED":
        return t("format");
      default:
        return t("failed");
    }
  };

  return {
    available,
    state,
    problem: failure === null ? null : words(failure),
    toggle: (): void => {
      if (state === "recording") recorder.current?.stop();
      else if (state === "idle") void start();
    },
  };
}
