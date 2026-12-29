"use client";

import { useItemTitle } from "@mosaic/ui/lib/page-title";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button, buttonVariants } from "@mosaic/ui/components/ui/button";
import { SelectField } from "@mosaic/ui/components/select-field";
import {
  ArrowsLeftRight,
  Check,
  Copy,
  DownloadSimple,
  FolderOpen,
  X,
  Code,
  Eye,
  ClockCounterClockwise,
  ArrowCounterClockwise,
} from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { ArtifactContent } from "./ArtifactContent";
import { RelatedBlock } from "@/features/links/RelatedBlock";
import { PageActions } from "@/features/pages/PageActions";
import { downloadHref, KIND_ICON, previewOf } from "./artifact-meta.ts";
import { restoreArtifactVersion } from "@mosaic/api-client";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { DiffView } from "./DiffView";
import { DownloadMenu } from "./DownloadMenu";
import { useArtifactActions, useArtifactDetail, useArtifactVersions } from "./useArtifacts.ts";
import { Toggle } from "@mosaic/ui/components/ui/toggle";

type Mode = "view" | "code" | "diff";

/** No share button, an artifact has no public URL (ADR-0016) */
export function ArtifactPanel({
  id,
  onClose,
  inLibrary = false,
}: {
  id: string;
  onClose: () => void;
  /** the library link is pointless inside the library */
  inLibrary?: boolean;
}) {
  const t = useTranslations("artifacts");
  const format = useFormatter();
  const [version, setVersion] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // another artifact opens at its latest version, in view mode
  useEffect(() => {
    setVersion(null);
    setMode("view");
  }, [id]);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const detail = useArtifactDetail(id, version ?? undefined);
  const versions = useArtifactVersions(id);
  const shown = detail.data?.version.n ?? version ?? 1;
  const previous = useArtifactDetail(id, shown - 1, mode === "diff" && shown > 1);
  const { restoreVersion } = useArtifactActions();
  const offerUndo = useUndoToast();
  useItemTitle(detail.data?.artifact.title);

  if (detail.isError) {
    return (
      <div className="p-4">
        <ProblemNotice
          problem={toProblem(detail.error)}
          actionLabel={t("panel.close")}
          onAction={onClose}
        />
      </div>
    );
  }
  const artifact = detail.data?.artifact;
  if (!artifact || !detail.data) {
    return (
      <p role="status" className="text-muted-foreground p-5 text-sm">
        {t("panel.loading")}
      </p>
    );
  }

  const text = detail.data.text;
  const latest = artifact.version;
  const Icon = KIND_ICON[artifact.kind];
  const hasText = text !== null;
  const canCompare = hasText && shown > 1;
  const effectiveMode: Mode = mode === "diff" && !canCompare ? "view" : mode;
  const at = (date: Date): string =>
    format.dateTime(date, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const copy = async (): Promise<void> => {
    if (text === null) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section aria-label={t("panel.label")} className="flex h-full min-h-0 flex-col">
      <header className="border-border flex flex-col gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="bg-surface-warm grid size-8 shrink-0 place-items-center rounded-small">
            <Icon weight="duotone" className="text-accent-text size-[18px]" aria-hidden="true" />
          </span>
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{artifact.title}</h2>
          {artifact.deletedAt !== null && <span className="text-warn text-xs">{t("inTrash")}</span>}
          <Button variant="ghost" size="icon-sm" aria-label={t("panel.close")} onClick={onClose}>
            <X weight="bold" />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasText && previewOf(artifact) !== "code" && (
            <Segmented
              label={t("panel.mode")}
              value={effectiveMode === "diff" ? "view" : effectiveMode}
              onChange={setMode}
              options={[
                { value: "view", icon: Eye, label: t("panel.view") },
                { value: "code", icon: Code, label: t("panel.code") },
              ]}
            />
          )}
          <SelectField
            className="w-auto min-w-28"
            aria-label={t("panel.versions")}
            icon={ClockCounterClockwise}
            value={String(shown)}
            onValueChange={(value) => {
              const next = Number(value);
              setVersion(next === latest ? null : next);
            }}
            options={(versions.data?.versions ?? [{ n: shown, createdAt: new Date() }]).map(
              (item) => ({
                value: String(item.n),
                label: t("version", { n: item.n }),
                hint: at(item.createdAt),
              }),
            )}
          />
          {canCompare && (
            <Toggle
              pressed={effectiveMode === "diff"}
              onPressedChange={(pressed) => setMode(pressed ? "diff" : "view")}
              className={buttonVariants({
                variant: effectiveMode === "diff" ? "primary" : "secondary",
                size: "sm",
              })}
            >
              <ArrowsLeftRight weight="regular" />
              {t("panel.compare")}
            </Toggle>
          )}
          <span className="ml-auto flex items-center gap-1">
            {artifact.kind === "html" && artifact.deletedAt === null && (
              <PageActions artifactId={artifact.id} />
            )}
            {hasText && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("panel.copy")}
                onClick={() => void copy()}
              >
                {copied ? (
                  <Check weight="bold" className="text-success" />
                ) : (
                  <Copy weight="regular" />
                )}
              </Button>
            )}
            {hasText && previewOf(artifact) === "markdown" ? (
              <DownloadMenu id={artifact.id} title={artifact.title} version={shown} />
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("panel.download")}
                render={<a href={downloadHref(artifact.id, shown)} download />}
              >
                <DownloadSimple weight="regular" />
              </Button>
            )}
            {!inLibrary && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("panel.openInLibrary")}
                render={<Link href={`/artifacts?open=${artifact.id}`} />}
              >
                <FolderOpen weight="regular" />
              </Button>
            )}
          </span>
        </div>
        <p className="text-meta font-mono text-[11px]" aria-live="polite">
          {copied
            ? t("panel.copied")
            : `${t("version", { n: shown })} · ${at(detail.data.version.createdAt)}`}
        </p>
      </header>

      {shown !== latest && (
        <div className="bg-accent-soft border-border flex items-center gap-3 border-b px-4 py-2 text-[13px]">
          <span className="flex-1">{t("panel.olderVersion", { n: shown })}</span>
          <Button
            size="sm"
            loading={restoreVersion.isPending}
            onClick={() =>
              restoreVersion.mutate(
                { path: { id }, body: { version: shown } },
                {
                  onSuccess: () => {
                    setVersion(null);
                    // undo is the same call with the previous latest version
                    offerUndo(t("panel.restored", { n: shown }), () =>
                      restoreArtifactVersion({
                        path: { id },
                        body: { version: latest },
                        throwOnError: true,
                      }),
                    );
                  },
                },
              )
            }
          >
            <ArrowCounterClockwise weight="bold" aria-hidden="true" />
            {t("panel.restoreVersion")}
          </Button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
        {effectiveMode === "diff" &&
        previous.data?.text !== undefined &&
        previous.data.text !== null ? (
          <DiffView
            before={previous.data.text}
            after={text ?? ""}
            beforeLabel={t("version", { n: shown - 1 })}
            afterLabel={t("version", { n: shown })}
          />
        ) : (
          <ArtifactContent
            artifact={artifact}
            text={text}
            version={shown}
            mode={effectiveMode === "code" ? "code" : "view"}
          />
        )}
      </div>

      {artifact.deletedAt === null && (
        <div className="max-h-2/5 shrink-0 overflow-auto px-4 pb-3">
          <RelatedBlock record={{ type: "core/artifact", id: artifact.id }} />
        </div>
      )}
    </section>
  );
}
