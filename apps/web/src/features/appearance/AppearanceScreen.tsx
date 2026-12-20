"use client";

import {
  activateThemeMutation,
  createThemeMutation,
  deleteThemeMutation,
  listThemesOptions,
  listThemesQueryKey,
  schemas,
  type Theme,
  type ThemeInput,
  type ThemeTokens,
  updateThemeMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { UploadSimple } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { saveBlob } from "@/shared/files/save-blob";
import { ChatTextCard } from "./ChatTextCard";
import { MobileNavigationCard } from "./MobileNavigationCard";
import { PackagedThemes } from "./PackagedThemes";
import { sentPalette } from "./sent-palette.ts";
import { ThemeCard } from "./ThemeCard";
import { ThemeEditorDialog } from "./ThemeEditorDialog";
import { ToastPlaceCard } from "./ToastPlaceCard";

const MAX_FILE = 20_000;

const download = (theme: ThemeInput): void =>
  saveBlob(
    new Blob([JSON.stringify(theme, null, 2)], { type: "application/json" }),
    `${theme.name}.theme.json`,
  );

export function AppearanceScreen() {
  const t = useTranslations("appearance");
  const common = useTranslations("common");
  const router = useRouter();
  const client = useQueryClient();
  const list = useQuery(listThemesOptions());
  const file = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<Theme | null>(null);
  const [badFile, setBadFile] = useState(false);
  // the stylesheet of the theme comes with the page from the server
  const redraw = async (): Promise<void> => {
    await client.invalidateQueries({ queryKey: listThemesQueryKey() });
    router.refresh();
  };
  const options = { onSuccess: redraw };
  const activate = useMutation({ ...activateThemeMutation(), ...options, meta: QUIET_SUCCESS });
  const create = useMutation({ ...createThemeMutation(), ...options });
  const remove = useMutation({
    ...deleteThemeMutation(),
    ...options,
    meta: { success: common("deleted") },
  });
  const update = useMutation({
    ...updateThemeMutation(),
    onSuccess: async () => {
      setEditing(null);
      await redraw();
    },
  });

  const copy = (name: string, tokens: ThemeTokens): void =>
    create.mutate({ body: { name: t("copyOf", { name }).slice(0, 60), tokens } });

  const take = async (picked: File | undefined): Promise<void> => {
    if (!picked) return;
    let content: unknown;
    try {
      content = picked.size > MAX_FILE ? undefined : JSON.parse(await picked.text());
    } catch {
      content = undefined;
    }
    const parsed = schemas.zThemeInput.safeParse(content);
    setBadFile(!parsed.success);
    if (!parsed.success) return;
    const { fonts, dark, light, ...tokens } = parsed.data.tokens;
    const { sans, mono } = fonts ?? {};
    create.mutate({
      body: {
        name: parsed.data.name,
        tokens: {
          ...tokens,
          dark: sentPalette(dark),
          light: sentPalette(light),
          fonts: { ...(sans !== undefined && { sans }), ...(mono !== undefined && { mono }) },
        },
      },
    });
  };

  const cards = list.data
    ? [
        { id: null, name: t("builtIn"), tokens: list.data.builtIn, warnings: [] },
        ...list.data.themes,
      ]
    : [];

  return (
    <SettingsPage
      subtitle={t("subtitle")}
      actions={
        <>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              void take(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button onClick={() => file.current?.click()}>
            <UploadSimple weight="duotone" aria-hidden="true" />
            {t("import")}
          </Button>
        </>
      }
    >
      {badFile && (
        <p role="alert" className="text-danger text-sm">
          {t("badFile")}
        </p>
      )}
      <FailureNotice error={list.error} />
      <ChatTextCard />
      <ToastPlaceCard />
      <MobileNavigationCard />
      <ul className="grid gap-3 sm:grid-cols-2" aria-label={t("title")}>
        {cards.map((theme) => {
          const own = list.data?.themes.find((item) => item.id === theme.id);
          return (
            <ThemeCard
              key={theme.id ?? "built-in"}
              name={theme.name}
              tokens={theme.tokens}
              warnings={theme.warnings.length}
              on={theme.id === (list.data?.activeId ?? null)}
              activating={activate.isPending}
              onActivate={() => activate.mutate({ body: { id: theme.id } })}
              onDuplicate={() => copy(theme.name, theme.tokens)}
              onExport={() => download({ name: theme.name, tokens: theme.tokens })}
              {...(own && {
                onEdit: () => setEditing(own),
                onRemove: async () => {
                  if (
                    await confirmDialog({
                      title: t("confirmRemove", { name: own.name }),
                      destructive: true,
                    })
                  )
                    remove.mutate({ path: { id: own.id } });
                },
              })}
            />
          );
        })}
      </ul>
      <PackagedThemes
        themes={list.data?.packaged ?? []}
        adding={create.isPending}
        onAdd={(name, tokens) => create.mutate({ body: { name: name.slice(0, 60), tokens } })}
      />
      {editing && (
        <ThemeEditorDialog
          key={editing.id}
          theme={editing}
          saving={update.isPending}
          onClose={() => setEditing(null)}
          onSave={(body) => update.mutate({ path: { id: editing.id }, body })}
        />
      )}
    </SettingsPage>
  );
}
