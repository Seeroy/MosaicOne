"use client";

import { SettingRow } from "@mosaic/ui/components/setting-row";
import {
  checkTelegramMiniAppMutation,
  setTelegramMiniAppMutation,
  type TelegramConnection,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Switch } from "@mosaic/ui/components/ui/switch";
import {
  DeviceMobile,
  PencilSimple,
  PlugsConnected,
  List,
  Check,
  Trash,
} from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK, QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useToast } from "@/shared/toast/useToast";
import { Panel } from "./Panel";
import { MiniAppAddressDialog } from "./MiniAppAddressDialog";

interface MiniAppPanelProps {
  connection: TelegramConnection;
  onSaved: (next: TelegramConnection) => void;
}

export function MiniAppPanel({ connection, onSaved }: MiniAppPanelProps) {
  const t = useTranslations("telegramSettings.miniApp");
  const common = useTranslations("common");
  const toast = useToast();
  const { miniApp } = connection;
  const save = useMutation({
    ...setTelegramMiniAppMutation(),
    onSuccess: onSaved,
    // the switches show their result, the label form toasts on its own
    meta: QUIET_SUCCESS,
  });
  const check = useMutation({ ...checkTelegramMiniAppMutation(), meta: OWN_FEEDBACK });
  const [label, setLabel] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menuLabel = (label ?? miniApp.menuLabel).trim();
  const change = (next: Partial<{ enabled: boolean; menuButton: boolean }>): void =>
    save.mutate({
      body: {
        enabled: miniApp.enabled,
        menuButton: miniApp.menuButton,
        menuLabel: miniApp.menuLabel,
        ...next,
      },
    });

  return (
    <Panel
      id="miniapp-title"
      tour="telegram-miniapp"
      icon={DeviceMobile}
      title={t("title")}
      aside={
        <Switch
          aria-label={t("enable")}
          checked={miniApp.enabled}
          disabled={save.isPending}
          // turning it off signs devices out, so confirm
          onCheckedChange={(checked) => (checked ? change({ enabled: true }) : setConfirming(true))}
        />
      }
    >
      <p className="text-muted-foreground text-sm">{miniApp.enabled ? t("on") : t("off")}</p>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t("address")}</span>
        <code className="bg-surface-warm rounded-small px-3 py-2 font-mono text-sm break-all">
          {miniApp.effectiveUrl}
        </code>
        <p className="text-muted-foreground text-xs">
          {miniApp.url === null ? t("defaultAddress") : t("ownAddress")}
          {!miniApp.effectiveUrl.startsWith("https://") && ` ${t("needsHttps")}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <PencilSimple weight="duotone" />
          {t("changeAddress")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          loading={check.isPending}
          onClick={() => check.mutate({})}
        >
          <PlugsConnected weight="duotone" />
          {t("check")}
        </Button>
      </div>
      <FailureNotice error={check.error} />
      {check.data && (
        <p role="status" className="text-sm">
          {check.data.reachable
            ? t("reachable", { status: check.data.status ?? 200 })
            : check.data.reason === null
              ? t("badStatus", { status: check.data.status ?? 0 })
              : t(`unreachable.${check.data.reason}`)}
        </p>
      )}

      <SettingRow
        icon={List}
        title={t("menuButton")}
        checked={miniApp.menuButton}
        disabled={!miniApp.enabled || save.isPending}
        onCheckedChange={(checked) => change({ menuButton: checked })}
      />
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(
            {
              body: { enabled: miniApp.enabled, menuButton: miniApp.menuButton, menuLabel },
            },
            { onSuccess: () => toast.show(common("saved")) },
          );
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="menu-label">{t("menuLabel")}</Label>
          <Input
            id="menu-label"
            className="w-56"
            maxLength={40}
            value={label ?? miniApp.menuLabel}
            disabled={!miniApp.enabled || !miniApp.menuButton}
            onChange={(event) => setLabel(event.target.value)}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={menuLabel === "" || menuLabel === miniApp.menuLabel}
          loading={save.isPending}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("saveLabel")}
        </Button>
      </form>

      <p className="text-muted-foreground text-sm">
        {t("botFather", { url: miniApp.effectiveUrl })}
      </p>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmOff.title")}</DialogTitle>
            <DialogDescription>{t("confirmOff.text")}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {common("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirming(false);
                change({ enabled: false });
              }}
            >
              <Trash weight="bold" aria-hidden="true" />
              {t("confirmOff.action")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <MiniAppAddressDialog
        key={miniApp.url ?? ""}
        open={editing}
        current={miniApp.url ?? ""}
        placeholder={miniApp.defaultUrl}
        onOpenChange={setEditing}
        onSaved={onSaved}
      />
    </Panel>
  );
}
