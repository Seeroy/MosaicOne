"use client";

import type { McpServer } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { Check, CircleDashed, CircleNotch, Key, SignIn, Warning } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

const STATUSES = {
  new: { icon: CircleDashed, tone: "[--tone:var(--meta)]" },
  ready: { icon: Check, tone: "[--tone:var(--success)]" },
  error: { icon: Warning, tone: "[--tone:var(--danger)]" },
  needs_keys: { icon: Key, tone: "[--tone:var(--warn)]" },
  needs_auth: { icon: SignIn, tone: "[--tone:var(--warn)]" },
  checking: { icon: CircleNotch, tone: "[--tone:var(--meta)]" },
} as const satisfies Record<McpServer["status"] | "checking", unknown>;

export function StatusPill({ server }: { server: Pick<McpServer, "status" | "checking"> }) {
  const t = useTranslations("extensions.status");
  const status = server.checking ? "checking" : server.status;
  const { icon: Mark, tone } = STATUSES[status];
  return (
    <span
      className={cn(
        tone,
        "inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--tone)_14%,transparent)] px-2 py-0.5 text-[11px] font-medium text-(--tone)",
      )}
    >
      <Mark
        weight="bold"
        className={cn("size-3", server.checking && "motion-safe:animate-spin")}
        aria-hidden="true"
      />
      {t(status)}
    </span>
  );
}
