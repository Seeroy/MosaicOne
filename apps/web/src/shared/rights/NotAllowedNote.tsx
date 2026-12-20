"use client";

import { NoteBox } from "@mosaic/ui/components/note-box";
import { Lock } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

type Refusal =
  | "AI_OWN_KEYS_NOT_ALLOWED"
  | "API_TOKENS_NOT_ALLOWED"
  | "WEB_SEARCH_NOT_ALLOWED"
  | "REMOTE_MCP_NOT_ALLOWED"
  | "SHARING_NOT_ALLOWED";

/** says before anything is tried what the api would answer, in the words of the error */
export function NotAllowedNote({ code }: { code: Refusal }) {
  const t = useTranslations("errors");
  return (
    <NoteBox icon={Lock}>
      <b className="block">{t(`${code}.title`)}</b>
      {t(`${code}.explanation`)}. {t(`${code}.action`)}.
    </NoteBox>
  );
}
