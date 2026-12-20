"use client";

import type { ModuleDraft } from "@mosaic/api-client";
import { UiNodeSchema } from "@mosaic/renderer";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { UiSchema } from "@mosaic/ui/components/ui-schema/render";
import {
  Check,
  CopySimple,
  NotePencil,
  PencilSimple,
  Plugs,
  Trash,
  Warning,
  X,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { ModuleDraftEditor } from "./ModuleDraftEditor";
import type { State } from "./ModuleDraftList";

export function ModuleDraftCard({
  draft,
  state,
  onDecided,
  mainButton = false,
  place = "page",
}: {
  draft: ModuleDraft;
  state: State;
  onDecided?: (approved: boolean) => void;
  /** saved by the native main button, so the card keeps only "Edit" and "Decline" */
  mainButton?: boolean;
  /** in a dialog the window is the card: no frame of its own, and its title names the window */
  place?: "page" | "dialog";
}) {
  const t = useTranslations("moduleDrafts");
  const locale = useLanguage();
  const [editing, setEditing] = useState(false);
  const busy = state.busy === draft.id;
  const problem = state.problem?.id === draft.id ? state.problem.problem : null;
  const view = draft.card ? UiNodeSchema.safeParse(draft.card) : null;
  const decide = async (approve: boolean): Promise<void> => {
    if (await state.decide(draft.id, approve)) onDecided?.(approve);
  };
  const inDialog = place === "dialog";
  const Frame = inDialog ? "div" : Card;
  const Glyph = draft.destructive && inDialog ? Warning : NotePencil;
  const size = inDialog ? "default" : "sm";
  const confirm = !mainButton && (
    <Button
      size={size}
      variant={draft.destructive ? "destructive" : "primary"}
      // as in `confirmDialog`: the safe answer takes the focus when the other one destroys something
      autoFocus={inDialog && !draft.destructive}
      loading={busy}
      disabled={!draft.available}
      onClick={() => void decide(true)}
    >
      {draft.destructive ? <Trash weight="bold" /> : <Check weight="bold" />}
      {draft.kind === "entity" ? t("save") : t("confirm")}
    </Button>
  );
  const edit = draft.fields.length > 0 && (
    <Button
      size={size}
      variant="secondary"
      disabled={busy || !draft.available}
      onClick={() => {
        state.clearProblem();
        setEditing(true);
      }}
    >
      <PencilSimple weight="duotone" />
      {t("edit")}
    </Button>
  );
  const decline = (
    <Button
      size={size}
      variant="ghost"
      autoFocus={inDialog && draft.destructive}
      disabled={busy}
      onClick={() => void decide(false)}
    >
      <X weight="bold" />
      {t("decline")}
    </Button>
  );
  return (
    <Frame className={inDialog ? "flex flex-col gap-3" : "border-primary gap-3 border-dashed p-4"}>
      {inDialog ? (
        <DialogHeader>
          <Glyph
            weight="duotone"
            className={draft.destructive ? "text-danger size-7" : "text-accent-text size-7"}
            aria-hidden="true"
          />
          <DialogTitle className="break-words">{draft.title}</DialogTitle>
          <DialogDescription>{draft.module.name[locale]}</DialogDescription>
        </DialogHeader>
      ) : (
        <header className="flex items-start gap-3">
          <Glyph weight="duotone" className="text-accent-text size-6 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] leading-snug font-semibold">{draft.title}</h3>
            <p className="text-meta text-xs">{draft.module.name[locale]}</p>
          </div>
        </header>
      )}
      {view?.success ? (
        <UiSchema schema={view.data} options={{ locale }} />
      ) : (
        draft.rows.length > 0 && (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            {draft.rows.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="text-right font-medium break-words">{row.value}</dd>
              </div>
            ))}
          </dl>
        )
      )}
      {draft.duplicate && (
        <p className="text-warn flex items-center gap-1.5 text-xs">
          <CopySimple weight="duotone" className="size-4" aria-hidden="true" />
          {t("duplicate")}
        </p>
      )}
      {draft.note && <p className="text-muted-foreground text-xs">{draft.note}</p>}
      {!draft.available && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Plugs weight="duotone" className="size-4" aria-hidden="true" />
          {t("unavailable")}
        </p>
      )}
      {draft.interrupted && <p className="text-warn text-xs">{t("interrupted")}</p>}
      {draft.error && !problem && (
        <p className="text-danger text-xs break-words">{t("failed", { error: draft.error })}</p>
      )}
      {problem && !editing && <ProblemNotice problem={problem} />}
      {inDialog ? (
        <DialogFooter>
          {decline}
          {edit}
          {confirm}
        </DialogFooter>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {confirm}
          {edit}
          {decline}
        </div>
      )}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editHint")}</DialogDescription>
          {editing && (
            <ModuleDraftEditor draft={draft} state={state} close={() => setEditing(false)} />
          )}
        </DialogContent>
      </Dialog>
    </Frame>
  );
}
