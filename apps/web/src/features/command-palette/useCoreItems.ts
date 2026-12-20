"use client";

import type { SearchResults } from "@mosaic/api-client";
import {
  Brain,
  CalendarBlank,
  ChatCircle,
  ClockCountdown,
  Files,
  FolderSimple,
} from "@phosphor-icons/react";
import { useMemo } from "react";
import { isFoundPath, type PaletteItem } from "./palette-item.ts";

type Group = SearchResults["groups"][number];
type CoreSource = Exclude<Group["source"], "module">;

const LOOKS = {
  chats: { group: "chat", icon: ChatCircle },
  projects: { group: "project", icon: FolderSimple },
  artifacts: { group: "artifact", icon: Files },
  calendar: { group: "event", icon: CalendarBlank },
  memory: { group: "memory", icon: Brain },
  jobs: { group: "job", icon: ClockCountdown },
} as const satisfies Record<CoreSource, Pick<PaletteItem, "group" | "icon">>;

export function useCoreItems(groups: readonly Group[]): PaletteItem[] {
  return useMemo(
    () =>
      groups.flatMap(({ source, hits }) => {
        if (source === "module") return [];
        const look = LOOKS[source];
        return hits.flatMap((hit): PaletteItem[] => {
          const { path } = hit;
          if (path === undefined || !isFoundPath(path)) return [];
          return [
            {
              id: `found:${path}`,
              label: hit.title,
              snippet: hit.snippet,
              href: path,
              icon: look.icon,
              group: hit.ref?.type === "chat.message" ? "message" : look.group,
            },
          ];
        });
      }),
    [groups],
  );
}
