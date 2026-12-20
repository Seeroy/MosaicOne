"use client";

import { useFormatter } from "next-intl";

export function useStamp() {
  const format = useFormatter();
  return (date: Date): string =>
    format.dateTime(new Date(date), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
}
