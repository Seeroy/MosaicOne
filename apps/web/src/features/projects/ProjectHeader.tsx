"use client";

import { DotsThree, FolderSimple, PencilSimple, PushPin, Trash } from "@phosphor-icons/react";
import { type Project, restoreProject } from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { confirmDialog, promptDialog } from "@mosaic/ui/modals";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { useProject } from "./useProjects.ts";
import { Toggle } from "@mosaic/ui/components/ui/toggle";

export function ProjectHeader({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const router = useRouter();
  const offerUndo = useUndoToast();
  const { update, remove, refresh } = useProject(project.id);
  const path = { id: project.id };

  const rename = async (): Promise<void> => {
    const title = await promptDialog({
      title: t("rename"),
      label: t("name"),
      initialValue: project.title,
    });
    const next = title?.trim().slice(0, 80);
    if (next && next !== project.title) update.mutate({ path, body: { title: next } });
  };

  const erase = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: t("deleteConfirm", { title: project.title }),
      description: t("deleteText"),
      destructive: true,
    });
    if (!sure) return;
    const deleted = t("deleted");
    // not `mutate`, the page unmounts with the project and drops per-call callbacks
    try {
      await remove.mutateAsync({ path });
    } catch {
      // the mutation keeps the error and the header shows it
      return;
    }
    router.push("/chats");
    offerUndo(deleted, () => restoreProject({ path, throwOnError: true }));
    await refresh();
  };

  const failure = update.error ?? remove.error;

  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ModuleTile color="core" className="size-12 shrink-0">
          <FolderSimple weight="duotone" className="size-6" />
        </ModuleTile>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[28px] leading-tight font-semibold tracking-tight">
            {project.title}
          </h1>
          <p className="text-meta font-mono text-xs">
            {t("summary", { chats: project.chatCount, files: project.fileCount })}
          </p>
        </div>
        <Toggle
          pressed={project.pinned}
          aria-label={project.pinned ? t("unpin") : t("pin")}
          title={project.pinned ? t("unpin") : t("pin")}
          disabled={update.isPending && update.variables?.body.pinned !== undefined}
          onPressedChange={(pinned) => update.mutate({ path, body: { pinned } })}
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <PushPin
            weight={project.pinned ? "fill" : "duotone"}
            className={project.pinned ? "text-accent-text" : undefined}
          />
        </Toggle>
        <DropdownMenu>
          <DropdownMenuTrigger
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label={t("menu")}
          >
            <DotsThree weight="bold" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => void rename()}>
              <PencilSimple weight="duotone" />
              {t("rename")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void erase()}>
              <Trash weight="duotone" />
              {t("delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <FailureNotice error={failure} />
    </header>
  );
}
