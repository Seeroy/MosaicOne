"use client";

import type { GivenShare } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { Bell, Eye, PencilSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { useShareActions } from "./useShareActions";

/** What the owner can still decide about one grant: what the person may do, who else reads it, whether to hear of changes */
export function GivenShareControls({
  share,
  canRaise,
}: {
  share: GivenShare;
  /** the kind lets the other side change it, so a reader may be raised to an editor */
  canRaise: boolean;
}) {
  const t = useTranslations("sharing");
  const actions = useShareActions();
  const assistantId = useId();
  const notifyId = useId();
  const editing = share.level === "write";

  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
      {(canRaise || editing) && (
        <Segmented<"read" | "write">
          label={t("dialog.level")}
          value={share.level}
          onChange={(level) => actions.level.mutate({ path: { id: share.id }, body: { level } })}
          options={[
            { value: "read", label: t("dialog.levelRead"), icon: Eye },
            { value: "write", label: t("dialog.levelWrite"), icon: PencilSimple },
          ]}
        />
      )}
      <div className="flex items-center gap-2">
        <label htmlFor={assistantId} className="text-muted-foreground text-[13px]">
          {t("assistantTitle")}
        </label>
        <Switch
          id={assistantId}
          checked={share.assistant}
          onCheckedChange={(assistant) =>
            actions.assistant.mutate({ path: { id: share.id }, body: { assistant } })
          }
        />
      </div>
      {editing && (
        <div className="flex items-center gap-2">
          <Bell weight="duotone" className="text-muted-foreground size-4" aria-hidden="true" />
          <label htmlFor={notifyId} className="text-muted-foreground text-[13px]">
            {t("notifyOwnerTitle")}
          </label>
          <Switch
            id={notifyId}
            checked={share.notifyOwner}
            onCheckedChange={(notifyOwner) =>
              actions.notifyOwner.mutate({ path: { id: share.id }, body: { notifyOwner } })
            }
          />
        </div>
      )}
    </div>
  );
}
