"use client";

import {
  type CaptureItem,
  listMessagesQueryKey,
  saveCaptureMutation,
  undoToolCallMutation,
} from "@mosaic/api-client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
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
import { ArrowUUpLeft, Bell, CheckSquare, Note, Check, FloppyDisk } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useMiniApp } from "@/shared/telegram/useMiniApp";
import { useToast } from "@/shared/toast/useToast";

const ICONS = { note: Note, task: CheckSquare, reminder: Bell } as const;

export function CaptureBar({
  conversationId,
  items,
  text,
  onSaved,
  label,
  compact = false,
}: {
  conversationId: string;
  items: readonly CaptureItem[];
  text: string;
  onSaved: () => void;
  /** replaces the default hint when "without AI" does not fit */
  label?: string;
  compact?: boolean;
}) {
  const t = useTranslations("chat.capture");
  const common = useTranslations("common");
  const toast = useToast();
  const queryClient = useQueryClient();
  const channel = useMiniApp() === null ? "web" : "miniapp";
  const [asking, setAsking] = useState<{ title: string; text: string } | null>(null);
  const [at, setAt] = useState("");
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: listMessagesQueryKey({ path: { id: conversationId }, query: { limit: 100 } }),
    });
  const undo = useMutation({
    ...undoToolCallMutation(),
    meta: { success: common("undone") },
    onSuccess: () => void refresh(),
  });
  const save = useMutation({
    ...saveCaptureMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: (result, variables) => {
      if (result.kind === "needs_date") {
        setAsking({ title: result.title, text: variables.body.text });
        return;
      }
      setAsking(null);
      setAt("");
      onSaved();
      void refresh();
      toast.show(t(`saved.${result.item}`), {
        label: t("undo"),
        icon: ArrowUUpLeft,
        onClick: () => undo.mutate({ path: { id: result.toolCallId } }),
      });
    },
  });
  const words = text.trim();

  return (
    <div className="flex flex-col gap-2">
      {compact ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                className="size-10 rounded-full"
                size="icon"
                aria-label={t("choose")}
                title={t("choose")}
                disabled={words === ""}
                loading={save.isPending}
              >
                <FloppyDisk weight="fill" aria-hidden="true" />
              </Button>
            }
          />
          <DropdownMenuContent side="top" align="end">
            {items.map((item) => {
              const Icon = ICONS[item];
              return (
                <DropdownMenuItem
                  key={item}
                  onClick={() => save.mutate({ body: { item, text: words, channel } })}
                >
                  <Icon weight="duotone" aria-hidden="true" />
                  {t(`item.${item}`)}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div
          role="group"
          aria-label={label ?? t("label")}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-meta text-xs whitespace-nowrap max-sm:sr-only">
            {label ?? t("label")}
          </span>
          {items.map((item) => {
            const Icon = ICONS[item];
            return (
              <Button
                key={item}
                variant="outline"
                size="sm"
                className="min-w-0 max-sm:flex-1 max-sm:px-1.5"
                disabled={words === ""}
                loading={save.isPending && save.variables?.body.item === item}
                onClick={() => save.mutate({ body: { item, text: words, channel } })}
              >
                <Icon weight="duotone" />
                {t(`item.${item}`)}
              </Button>
            );
          })}
        </div>
      )}
      {!compact && save.isError && asking === null && (
        <ProblemNotice problem={toProblem(save.error)} />
      )}
      <Dialog
        open={asking !== null || (compact && save.isError)}
        onOpenChange={(open) => {
          if (open) return;
          setAsking(null);
          save.reset();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(asking ? "when.title" : "choose")}</DialogTitle>
            <DialogDescription>{asking?.title}</DialogDescription>
          </DialogHeader>
          {asking && (
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (asking && at !== "")
                  save.mutate({ body: { item: "reminder", text: asking.text, at, channel } });
              }}
            >
              <Label htmlFor="capture-at">{t("when.label")}</Label>
              <Input
                id="capture-at"
                type="datetime-local"
                className="font-mono"
                value={at}
                onChange={(event) => setAt(event.target.value.slice(0, 16))}
              />
              {/* the api asks again if the moment has passed */}
              {save.data?.kind === "needs_date" && save.variables?.body.at !== undefined && (
                <p role="alert" className="text-destructive text-xs">
                  {t("when.past")}
                </p>
              )}
              <Button
                type="submit"
                className="self-start"
                disabled={at === ""}
                loading={save.isPending}
              >
                <Check weight="bold" aria-hidden="true" />
                {t("when.save")}
              </Button>
            </form>
          )}
          <FailureNotice error={save.error} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
