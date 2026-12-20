"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ToolLineView } from "./chat-state.ts";

/** The theme stylesheet comes from the server, so a change by the agent needs a refresh */
export function useThemeRefresh(lines: readonly ToolLineView[]): void {
  const router = useRouter();
  const changes = lines
    .filter((line) => line.name.startsWith("themes_") && line.status === "ok")
    .filter((line) => line.name !== "themes_list" && line.name !== "themes_fonts")
    .map((line) => `${line.callId}:${line.undone}`)
    .join();
  useEffect(() => {
    if (changes !== "") router.refresh();
  }, [changes, router]);
}
