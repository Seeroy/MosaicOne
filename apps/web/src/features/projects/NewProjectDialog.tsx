"use client";

import { FolderPlus } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { ChatMode } from "@/features/chats/chat-modes.ts";
import { ModeChoice } from "@/features/chats/ModeChoice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useProjects } from "./useProjects.ts";

export function NewProjectDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const t = useTranslations("projects");
  const { create } = useProjects();
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<ChatMode>("hub");
  const field = useId();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("newTitle")}</DialogTitle>
          <DialogDescription>{t("newHint")}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim() === "") return;
            create.mutate(
              { body: { title: title.trim(), mode } },
              {
                onSuccess: (project) => {
                  setTitle("");
                  onOpenChange(false);
                  onCreated(project.id);
                },
              },
            );
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={field}>{t("name")}</Label>
            <Input
              id={field}
              autoFocus
              value={title}
              maxLength={80}
              placeholder={t("namePlaceholder")}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <ModeChoice value={mode} onChange={setMode} />
          <FailureNotice error={create.error} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button
              variant="primary"
              type="submit"
              loading={create.isPending}
              disabled={title.trim() === ""}
            >
              <FolderPlus weight="bold" aria-hidden="true" />
              {t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
