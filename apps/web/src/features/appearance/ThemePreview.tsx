"use client";

import type { ThemeTokens } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";

export function ThemePreview({
  tokens,
  mode,
  className,
}: {
  tokens: ThemeTokens;
  mode: "dark" | "light";
  className?: string;
}) {
  const t = useTranslations("appearance.preview");
  const palette = tokens[mode];
  const depth = tokens.shadows.card;
  const shadow = `0 ${16 * depth}px ${36 * depth}px ${-22 * depth}px ${palette.shadow}`;
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--bg": palette.bg,
    "--surface-solid": palette.surface,
    "--surface-warm": palette.surfaceWarm,
    "--fg": palette.fg,
    "--muted": palette.muted,
    "--border": palette.border,
    "--accent": palette.accent,
    "--accent-on": palette.accentOn,
    "--accent-text": palette.accentText,
    "--success": palette.success,
    "--warn": palette.warn,
    "--danger": palette.danger,
  };
  return (
    <div aria-hidden="true" style={style} className={cn("bg-(--bg) p-3 text-(--fg)", className)}>
      <div
        className="flex flex-col gap-2 border border-(--border) bg-(--surface-solid) p-3"
        style={{ borderRadius: tokens.radius.card, boxShadow: shadow }}
      >
        <p className="text-sm font-semibold">{t("title")}</p>
        <p className="text-xs text-(--muted)">
          {t("text")} <span className="text-(--accent-text)">{t("link")}</span>
        </p>
        <div className="flex items-center gap-2">
          <span
            className="bg-(--accent) px-3 py-1 text-xs font-medium text-(--accent-on)"
            style={{ borderRadius: tokens.radius.control }}
          >
            {t("button")}
          </span>
          <span
            className="bg-(--surface-warm) px-2 py-1 text-xs"
            style={{ borderRadius: tokens.radius.small }}
          >
            {t("chip")}
          </span>
          <span className="ml-auto flex gap-1">
            {["bg-(--success)", "bg-(--warn)", "bg-(--danger)"].map((tone) => (
              <span key={tone} className={cn("size-2.5 rounded-full", tone)} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
