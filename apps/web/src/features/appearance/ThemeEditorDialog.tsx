"use client";

import type { Theme, ThemeInput, ThemeTokens } from "@mosaic/api-client";
import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Input } from "@mosaic/ui/components/ui/input";
import { Moon, Palette, Sun } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FontField } from "./FontField";
import { ThemePreview } from "./ThemePreview";

const COLOURS = [
  "bg",
  "surface",
  "surfaceWarm",
  "border",
  "fg",
  "muted",
  "meta",
  "accent",
  "accentOn",
  "accentText",
  "success",
  "warn",
  "danger",
  "shadow",
] as const satisfies readonly (keyof ThemeTokens["dark"])[];

const RADII = ["card", "control", "small"] as const;
const DEPTHS = ["card", "raised"] as const;
const HEX = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/;

export function ThemeEditorDialog({
  theme,
  saving,
  onClose,
  onSave,
}: {
  theme: Theme;
  saving: boolean;
  onClose: () => void;
  onSave: (input: ThemeInput) => void;
}) {
  const t = useTranslations("appearance");
  const [name, setName] = useState(theme.name);
  const [tokens, setTokens] = useState<ThemeTokens>(theme.tokens);
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const palette = tokens[mode];
  const dirty = name !== theme.name || tokens !== theme.tokens;
  const valid =
    name.trim() !== "" &&
    Object.values(tokens.fonts ?? {}).every((family) => FAMILY.test(family)) &&
    [tokens.dark, tokens.light].every((set) =>
      Object.values(set)
        .flat()
        .every((value) => HEX.test(value)),
    );

  const paint = (key: (typeof COLOURS)[number], value: string): void =>
    setTokens((now) => ({ ...now, [mode]: { ...now[mode], [key]: value } }));

  return (
    <EditorDialog
      open
      onClose={onClose}
      mark={
        <span className="bg-accent-soft text-accent-text rounded-small grid size-8 place-items-center">
          <Palette weight="duotone" className="size-4" aria-hidden="true" />
        </span>
      }
      label={t("editor")}
      dirty={dirty}
      saving={saving}
      canSave={valid}
      onSave={() => onSave({ name: name.trim(), tokens })}
    >
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        aria-label={t("name")}
        maxLength={60}
        className={editorTitle}
      />
      <ThemePreview
        tokens={valid ? tokens : theme.tokens}
        mode={mode}
        className="rounded-card shrink-0"
      />
      <Segmented
        label={t("mode")}
        value={mode}
        onChange={setMode}
        options={[
          { value: "dark", icon: Moon, label: t("dark") },
          { value: "light", icon: Sun, label: t("light") },
        ]}
      />
      <ul className="grid gap-2 sm:grid-cols-2">
        {COLOURS.map((key) => (
          <li key={key} className="flex items-center gap-2">
            <input
              type="color"
              aria-label={t(`colours.${key}`)}
              value={HEX.test(palette[key]) ? palette[key].slice(0, 7) : "#000000"}
              // the color picker has no alpha, so the two alpha digits are kept
              onChange={(event) => paint(key, event.target.value + palette[key].slice(7))}
              className="size-9 shrink-0 cursor-pointer bg-transparent"
            />
            <span className="min-w-0 flex-1 truncate text-sm">{t(`colours.${key}`)}</span>
            <Input
              aria-label={`${t(`colours.${key}`)}, hex`}
              aria-invalid={!HEX.test(palette[key])}
              value={palette[key]}
              onChange={(event) => paint(key, event.target.value.trim())}
              className="w-28 font-mono text-xs"
            />
          </li>
        ))}
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["sans", "mono"] as const).map((key) => (
          <FontField
            key={key}
            label={t(`fonts.${key}`)}
            value={tokens.fonts?.[key] ?? ""}
            onChange={(family) =>
              setTokens((now) => {
                const { [key]: _gone, ...others } = now.fonts ?? {};
                return { ...now, fonts: { ...others, ...(family !== "" && { [key]: family }) } };
              })
            }
          />
        ))}
      </div>
      <p className="text-muted-foreground text-xs">{t("fonts.hint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {RADII.map((key) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            <span className="flex justify-between">
              {t(`radius.${key}`)}
              <span className="text-meta font-mono text-xs">{tokens.radius[key]}</span>
            </span>
            <input
              type="range"
              min={0}
              max={32}
              value={tokens.radius[key]}
              onChange={(event) =>
                setTokens((now) => ({
                  ...now,
                  radius: { ...now.radius, [key]: Number(event.target.value) },
                }))
              }
              className="accent-primary"
            />
          </label>
        ))}
        {DEPTHS.map((key) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            <span className="flex justify-between">
              {t(`shadows.${key}`)}
              <span className="text-meta font-mono text-xs">
                {Math.round(tokens.shadows[key] * 100)}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={Math.round(tokens.shadows[key] * 100)}
              onChange={(event) =>
                setTokens((now) => ({
                  ...now,
                  shadows: { ...now.shadows, [key]: Number(event.target.value) / 100 },
                }))
              }
              className="accent-primary"
            />
          </label>
        ))}
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex justify-between">
            {t("aurora")}
            <span className="text-meta font-mono text-xs">{Math.round(tokens.aurora * 100)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={50}
            value={Math.round(tokens.aurora * 100)}
            onChange={(event) =>
              setTokens((now) => ({ ...now, aurora: Number(event.target.value) / 100 }))
            }
            className="accent-primary"
          />
        </label>
      </div>
    </EditorDialog>
  );
}
