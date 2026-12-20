"use client";

import { Books, Plus, X } from "@phosphor-icons/react";
import { addProjectFiles, type Artifact, type Project } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { formatBytes, KIND_ICON } from "@/features/artifacts/artifact-meta.ts";
import { UploadFailures } from "@/features/artifacts/UploadFailures";
import { useArtifactUpload } from "@/features/artifacts/useArtifactUpload.ts";
import { FileDropOverlay } from "@/shared/drop/FileDropOverlay";
import { useFileDrop } from "@/shared/drop/useFileDrop.ts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { AddFilesDialog } from "./AddFilesDialog";
import { SectionCard } from "./SectionCard";
import { useProject } from "./useProjects.ts";

export function KnowledgeCard({
  project,
  files,
}: {
  project: Project;
  files: readonly Artifact[];
}) {
  const t = useTranslations("projects");
  const locale = useLocale();
  const offerUndo = useUndoToast();
  const { removeFile, addFiles } = useProject(project.id);
  const [adding, setAdding] = useState(false);
  const uploads = useArtifactUpload();
  const drop = useFileDrop(
    (dropped) =>
      void uploads.send(dropped, (id) =>
        addFiles.mutateAsync({ path: { id: project.id }, body: { artifactIds: [id] } }),
      ),
  );

  const detach = (artifactId: string): void => {
    removeFile.mutate(
      { path: { id: project.id, artifactId } },
      {
        onSuccess: () =>
          offerUndo(t("detached"), () =>
            addProjectFiles({
              path: { id: project.id },
              body: { artifactIds: [artifactId] },
              throwOnError: true,
            }),
          ),
      },
    );
  };

  return (
    <div className="relative" {...drop.handlers}>
      {drop.over && <FileDropOverlay title={t("drop")} hint={t("dropHint")} />}
      <SectionCard
        icon={Books}
        title={t("files")}
        hint={t("filesHint")}
        action={
          <Button size="sm" loading={uploads.busy} onClick={() => setAdding(true)}>
            <Plus weight="bold" aria-hidden="true" />
            {t("add")}
          </Button>
        }
      >
        {project.mode === "clean" && (
          <p className="bg-accent-soft rounded-control px-3 py-2 text-[13px]">{t("cleanFiles")}</p>
        )}
        {files.length === 0 ? (
          <p className="text-muted-foreground py-2 text-center text-[13px]">{t("noFiles")}</p>
        ) : (
          <ul className="flex flex-col" aria-label={t("files")}>
            {files.map((file) => {
              const Glyph = KIND_ICON[file.kind];
              return (
                <li
                  key={file.id}
                  className="border-border flex min-h-11 items-center gap-2.5 border-b last:border-b-0"
                >
                  <Link
                    href={`/artifacts?open=${file.id}`}
                    className="hover:text-accent-text focus-visible:ring-ring rounded-small flex min-w-0 flex-1 items-center gap-2.5 py-1.5 outline-none focus-visible:ring-2"
                  >
                    <Glyph
                      weight="duotone"
                      className="text-accent-text size-[18px] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                      {file.title}
                    </span>
                    <span className="text-meta shrink-0 font-mono text-[11px]">
                      {formatBytes(file.size, locale)}
                    </span>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("detach", { title: file.title })}
                    loading={
                      removeFile.isPending && removeFile.variables?.path.artifactId === file.id
                    }
                    onClick={() => detach(file.id)}
                  >
                    <X weight="bold" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <UploadFailures failed={uploads.failed} />
        <FailureNotice error={removeFile.error} />
        <AddFilesDialog
          projectId={project.id}
          attached={new Set(files.map((file) => file.id))}
          open={adding}
          onClose={() => setAdding(false)}
        />
      </SectionCard>
    </div>
  );
}
