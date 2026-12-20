"use client";

import {
  getHomeLayoutQueryKey,
  type HomeChange,
  renderHomeWidgetQueryKey,
  updateHomeWidgetMutation,
} from "@mosaic/api-client";
import { type FieldValues, SchemaFields, valuesOf } from "@mosaic/ui/components/schema-form";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { defineModal, type ModalComponentProps } from "@mosaic/ui/modals";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { type Editable, editOf, refreshChoices } from "./widget-edit";

const PARAM_NAMES = ["days", "limit", "query"] as const;
const MAX_TITLE = 80;

interface Props {
  widget: Editable;
}

/** Closes with the values needed to undo */
function EditWidgetDialog({ modal, widget }: ModalComponentProps<Props, HomeChange>) {
  const t = useTranslations("home.widgets.editor");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const titleId = useId();
  const [title, setTitle] = useState(widget.title);
  const [values, setValues] = useState<FieldValues>(() => valuesOf(widget.fields));
  const [everyMinutes, setEveryMinutes] = useState(widget.everyMinutes);
  const save = useMutation({
    ...updateHomeWidgetMutation(),
    meta: OWN_FEEDBACK,
    // runs after pending layout changes
    scope: { id: "home-layout" },
    onSuccess: ({ board, previous }) => {
      queryClient.setQueryData(getHomeLayoutQueryKey(), board);
      // a pinned view is drawn by id, which does not change with params
      void queryClient.invalidateQueries({
        queryKey: renderHomeWidgetQueryKey({ path: { id: widget.id } }),
      });
      modal.close(previous);
    },
  });
  const fields = widget.fields.map((field) => {
    const known = PARAM_NAMES.find((name) => name === field.name && field.label === name);
    return known ? { ...field, label: t(`params.${known}`) } : field;
  });

  return (
    <Dialog {...modal.rootProps}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const body = editOf(widget, { title, values, everyMinutes });
            if (body) save.mutate({ path: { id: widget.id }, body });
            else modal.close(null);
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={titleId} className="text-[13px] font-medium">
              {t("name")}
            </label>
            <Input
              id={titleId}
              value={title}
              maxLength={MAX_TITLE}
              onChange={(event) => setTitle(event.target.value)}
              className="bg-surface-solid border-border-strong rounded-control h-10 px-3 pointer-coarse:h-11"
            />
          </div>
          {fields.length > 0 && (
            <SchemaFields fields={fields} values={values} onChange={setValues} />
          )}
          {everyMinutes !== null && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium">{t("refresh")}</span>
              <SelectField
                aria-label={t("refresh")}
                options={refreshChoices(widget.everyMinutes ?? everyMinutes).map((minutes) => ({
                  value: String(minutes),
                  label:
                    minutes % 60 === 0
                      ? t("hours", { n: minutes / 60 })
                      : t("minutes", { n: minutes }),
                }))}
                value={String(everyMinutes)}
                onValueChange={(next) => setEveryMinutes(Number(next))}
              />
            </div>
          )}
          <FailureNotice error={save.error} />
          <DialogFooter>
            <Button type="button" onClick={() => modal.close(null)}>
              {common("cancel")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={save.isPending}
              disabled={title.trim() === ""}
            >
              {common("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const editWidgetModal = defineModal<Props, HomeChange>({
  id: "home/edit-widget",
  component: EditWidgetDialog,
});
