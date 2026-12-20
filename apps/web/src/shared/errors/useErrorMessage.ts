"use client";

import { ErrorMessageSchema, format } from "@mosaic/i18n";
import { useMessages } from "next-intl";
import type { Problem } from "@/shared/api/problem";
import { useLanguage } from "@/shared/i18n/useLanguage";

export interface ErrorMessage {
  title: string;
  explanation: string;
  /** what to do, with the values of the problem filled in */
  hint: string;
}

/** Unknown codes read as INTERNAL; a module's own code brings its words along */
export function useErrorMessage(problem: Problem): ErrorMessage {
  const { errors } = useMessages();
  const locale = useLanguage();
  const entry = (code: string): unknown =>
    Object.entries(errors).find(([key]) => key === code)?.[1];
  const parsed = ErrorMessageSchema.safeParse(problem.texts?.[locale] ?? entry(problem.code));
  const message = parsed.success ? parsed.data : ErrorMessageSchema.parse(entry("INTERNAL"));
  // a missing placeholder value stays visible instead of turning into "undefined"
  const filled = (text: string): string => format(text, { ...problem.params });
  return {
    title: message.title,
    explanation: filled(message.explanation),
    hint: filled(message.action),
  };
}
