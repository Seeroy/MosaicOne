"use client";

import type { AuditEntry } from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { feedRow } from "@mosaic/ui/lib/feed-row";
import {
  Brain,
  CalendarBlank,
  Cube,
  Gear,
  Key,
  Lightning,
  PuzzlePiece,
  ShareNetwork,
  ShieldCheck,
  Sparkle,
  TelegramLogo,
  User,
  type Icon,
  FolderSimple,
  PlugsConnected,
} from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { AuditChangesToggle } from "./AuditChangesToggle";
import { performerOf, type Performer, statusOf, subjectOf } from "./audit-view.ts";
import { isSource } from "./audit-sources.ts";
import type { useActionText } from "./useActionText.ts";
import { AuditStatusBadge } from "./AuditStatusBadge.tsx";

const CATEGORY_ICONS: Partial<Record<string, Icon>> = {
  ai: Sparkle,
  auth: Key,
  automation: Lightning,
  calendar: CalendarBlank,
  extensions: PlugsConnected,
  job: Lightning,
  memory: Brain,
  module: PuzzlePiece,
  projects: FolderSimple,
  security: ShieldCheck,
  sharing: ShareNetwork,
  telegram: TelegramLogo,
  tool: Cube,
};

const PERFORMER_ICONS: Record<Performer, Icon> = {
  agent: Sparkle,
  owner: User,
  module: PuzzlePiece,
  system: Gear,
  administrator: ShieldCheck,
};

// show the channel only when it is not the web
const CHANNELS = new Set(["telegram", "miniapp", "mcp", "api"]);

export function AuditRow({
  entry,
  text,
  onOpen,
}: {
  entry: AuditEntry;
  text: ReturnType<typeof useActionText>;
  onOpen: () => void;
}) {
  const t = useTranslations("audit");
  const format = useFormatter();
  // a package entry has the module as its object, not as its author
  const about = entry.resourceType === "module_package" ? text.moduleOf(entry.resourceName) : null;
  const module = about ?? text.moduleOf(entry.moduleId);
  const Mark = module?.icon ?? CATEGORY_ICONS[entry.category] ?? Gear;
  const performer = performerOf(entry.actor);
  const Who = PERFORMER_ICONS[performer];
  const subject = about?.name ?? subjectOf(entry);
  const at = new Date(entry.createdAt);

  return (
    <li ref={feedRow} className="feed-row border-border flex gap-3 border-t px-4 py-3">
      <ModuleTile color={module?.color ?? "core"}>
        <Mark weight="duotone" className="size-4" />
      </ModuleTile>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="flex w-full items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            <button
              type="button"
              onClick={onOpen}
              className="rounded-small hover:text-accent-text focus-visible:ring-ring text-left text-sm font-medium break-words outline-none focus-visible:ring-2"
            >
              {text.title(entry)}
            </button>
            <AuditStatusBadge status={statusOf(entry)} />
            <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
              <Who weight="duotone" className="size-3.5" aria-hidden="true" />
              {t(`performer.${performer}`)}
              {CHANNELS.has(entry.source) && isSource(entry.source) && (
                <span className="text-meta">· {t(`source.${entry.source}`)}</span>
              )}
            </span>
          </div>
          <time dateTime={at.toISOString()} className="text-meta shrink-0 font-mono text-xs">
            {format.dateTime(at, { hour: "2-digit", minute: "2-digit" })}
          </time>
        </div>
        {subject && (
          <p className="text-muted-foreground line-clamp-2 text-[13px] break-words">{subject}</p>
        )}
        <AuditChangesToggle changes={entry.changes} />
      </div>
    </li>
  );
}
