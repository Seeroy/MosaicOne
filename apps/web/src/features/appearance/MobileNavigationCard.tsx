"use client";

import { getMobileNavigationQueryKey, setMobileNavigationMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@mosaic/ui/components/ui/select";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { ArrowDown, ArrowUp, DotsThreeCircle, SlidersHorizontal, X } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { MOBILE_TAB_LIMIT, moveTab } from "@/features/shell/mobile-tabs.ts";
import { useMobileTabs } from "@/features/shell/useMobileTabs.ts";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useMiniApp } from "@/shared/telegram/useMiniApp";

export function MobileNavigationCard() {
  const t = useTranslations("appearance.mobileNavigation");
  const nav = useTranslations("nav");
  const client = useQueryClient();
  const miniApp = useMiniApp();
  const {
    available,
    preference,
    tabs,
    showLabels: savedLabels,
  } = useMobileTabs(miniApp ? "miniapp" : "web", useModuleNav());
  const [draft, setDraft] = useState<string[]>();
  const [draftLabels, setDraftLabels] = useState<boolean>();
  const [draftStart, setDraftStart] = useState<string>();
  const save = useMutation({
    ...setMobileNavigationMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: (value) => {
      client.setQueryData(getMobileNavigationQueryKey(), value);
      setDraft(undefined);
      setDraftLabels(undefined);
      setDraftStart(undefined);
    },
  });
  const chosen = draft ?? tabs.map((tab) => tab.id);
  const items = chosen.flatMap((id) => {
    const item = available.find((tab) => tab.id === id);
    return item ? [item] : [];
  });
  const remaining = available.filter(({ id }) => !chosen.includes(id));
  const pending = preference.isPending || save.isPending;
  const showLabels = draftLabels ?? savedLabels;
  const savedStart = preference.data?.start ?? "chat";
  // a section of a removed module opens the chat, and reads as it
  const known = (id: string): string => (available.some((tab) => tab.id === id) ? id : "chat");
  const start = known(draftStart ?? savedStart);
  const changed = draft !== undefined || showLabels !== savedLabels || start !== known(savedStart);
  const starts = available.map(({ id, label }) => ({ value: id, label }));

  return (
    <section
      id="mobile-navigation"
      aria-labelledby="mobile-navigation-title"
      className="scroll-mt-4"
    >
      <Card className="gap-4 p-5">
        <div>
          <h2
            id="mobile-navigation-title"
            className="flex items-center gap-2 text-base font-semibold"
          >
            <SlidersHorizontal
              weight="duotone"
              className="text-accent-text size-5"
              aria-hidden="true"
            />
            {t("title")}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">{t("hint")}</p>
        </div>
        {preference.isSuccess && (
          <>
            <div
              className="bg-surface-warm border-border flex max-w-md gap-1 rounded-full border p-1.5"
              aria-hidden="true"
            >
              {items.map(({ id, label, icon: Icon }) => (
                <div
                  key={id}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-1 text-xs"
                >
                  <Icon weight="duotone" className="text-accent-text size-5" />
                  {showLabels && <span className="max-w-full truncate">{label}</span>}
                </div>
              ))}
              <div className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-1 text-xs">
                <DotsThreeCircle className="size-5" />
                {showLabels && <span className="max-w-full truncate">{nav("more")}</span>}
              </div>
            </div>
            <div className="flex min-h-11 max-w-lg items-center justify-between gap-4 pr-2">
              <span id="mobile-navigation-labels" className="text-sm">
                {t("showLabels")}
              </span>
              <Switch
                aria-labelledby="mobile-navigation-labels"
                checked={showLabels}
                disabled={pending}
                onCheckedChange={setDraftLabels}
              />
            </div>
            <div className="flex max-w-lg flex-col gap-1.5">
              <span className="text-sm" aria-hidden="true">
                {t("start")}
              </span>
              <Select
                items={starts}
                value={start}
                disabled={pending}
                onValueChange={(value) => {
                  if (value) setDraftStart(value);
                }}
              >
                <SelectTrigger aria-label={t("start")} className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {available.map(({ id, label, icon: Icon }) => (
                    <SelectItem key={id} value={id} label={label}>
                      <Icon weight="duotone" aria-hidden="true" />
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ol className="divide-border max-w-lg divide-y" aria-label={t("title")}>
              {items.map(({ id, label, icon: Icon }, index) => (
                <li key={id} className="flex min-h-12 items-center gap-2">
                  <Icon
                    weight="duotone"
                    className="text-accent-text size-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 text-sm">{label}</span>
                  <div className="flex shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={t("moveUp", { name: label })}
                      disabled={pending || index === 0}
                      onClick={() =>
                        setDraft(
                          moveTab(
                            items.map((item) => item.id),
                            index,
                            -1,
                          ),
                        )
                      }
                    >
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={t("moveDown", { name: label })}
                      disabled={pending || index === items.length - 1}
                      onClick={() =>
                        setDraft(
                          moveTab(
                            items.map((item) => item.id),
                            index,
                            1,
                          ),
                        )
                      }
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={t("remove", { name: label })}
                      disabled={pending || items.length <= 1}
                      onClick={() =>
                        setDraft(items.filter((item) => item.id !== id).map((item) => item.id))
                      }
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
            {items.length < MOBILE_TAB_LIMIT && remaining.length > 0 && (
              <Select
                value={null}
                disabled={pending}
                onValueChange={(value) => {
                  if (value) setDraft([...items.map((item) => item.id), value]);
                }}
              >
                <SelectTrigger aria-label={t("add")} className="min-h-11 w-full max-w-lg">
                  <SelectValue placeholder={t("add")} />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {remaining.map(({ id, label, icon: Icon }) => (
                    <SelectItem key={id} value={id} label={label}>
                      <Icon weight="duotone" aria-hidden="true" />
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                loading={save.isPending}
                disabled={!changed || pending || items.length === 0}
                onClick={() =>
                  save.mutate({
                    body: {
                      tabs: draft ? items.map((item) => item.id) : preference.data.tabs,
                      showLabels,
                      start: start === "chat" ? null : start,
                    },
                  })
                }
              >
                {t("save")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={
                  pending ||
                  (!changed &&
                    preference.data.tabs === null &&
                    preference.data.start === null &&
                    savedLabels)
                }
                onClick={() => {
                  if (
                    preference.data.tabs !== null ||
                    preference.data.start !== null ||
                    !savedLabels
                  ) {
                    save.mutate({ body: { tabs: null, showLabels: true, start: null } });
                  } else {
                    setDraft(undefined);
                    setDraftLabels(undefined);
                    setDraftStart(undefined);
                  }
                }}
              >
                {t("reset")}
              </Button>
            </div>
          </>
        )}
        {save.isSuccess && (
          <p className="text-muted-foreground text-sm" role="status">
            {t("saved")}
          </p>
        )}
        <FailureNotice error={preference.error ?? save.error} />
      </Card>
    </section>
  );
}
