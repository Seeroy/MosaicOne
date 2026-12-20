"use client";

import type { Artifact } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { DownloadSimple, File } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { downloadHref, previewOf } from "./artifact-meta.ts";
import { SandboxFrame } from "./SandboxFrame.tsx";
import { CsvTable } from "./CsvTable.tsx";
import { ArtifactSource } from "./ArtifactSource.tsx";
import { ImageView } from "./viewer/ImageView.tsx";

// pdf.js and the Mermaid sandbox are loaded only when such an artifact is opened
const PdfView = dynamic(() => import("./viewer/PdfView.tsx").then((m) => m.PdfView), {
  ssr: false,
});
const DiagramView = dynamic(() => import("./viewer/DiagramView.tsx").then((m) => m.DiagramView), {
  ssr: false,
});

export function ArtifactContent({
  artifact,
  text,
  version,
  mode,
}: {
  artifact: Artifact;
  text: string | null;
  version: number;
  mode: "view" | "code";
}) {
  const t = useTranslations("artifacts.panel");
  const preview = previewOf(artifact);
  const href = downloadHref(artifact.id, version);

  if (mode === "code" && text !== null) return <ArtifactSource text={text} />;

  switch (preview) {
    case "markdown":
      return text === "" ? (
        <p className="text-muted-foreground p-5 text-sm">{t("emptyText")}</p>
      ) : (
        <div className="mx-auto w-full max-w-[720px] overflow-auto p-5">
          <Markdown>{text ?? ""}</Markdown>
        </div>
      );
    case "html":
    case "svg":
      return text === null ? null : (
        <SandboxFrame
          artifactId={artifact.id}
          source={text}
          kind={preview}
          title={artifact.title}
          trashed={artifact.deletedAt !== null}
        />
      );
    case "table":
      return text === null ? null : <CsvTable text={text} />;
    case "code":
      return text === null ? null : <ArtifactSource text={text} />;
    case "diagram":
      return text === null ? null : <DiagramView source={text} title={artifact.title} />;
    case "pdf":
      return <PdfView key={`${artifact.id}:${version}`} id={artifact.id} version={version} />;
    case "image":
      return <ImageView key={href} src={href} title={artifact.title} />;
    case "audio":
      return (
        <div className="grid place-items-center p-6">
          <audio controls src={href} className="w-full max-w-md">
            <track kind="captions" />
          </audio>
        </div>
      );
    case "none":
      return (
        <div className="text-muted-foreground flex flex-col items-center gap-3 p-10 text-center text-sm">
          <File weight="duotone" className="size-10" aria-hidden="true" />
          <p>{t("noPreview")}</p>
          <Button render={<a href={href} download />}>
            <DownloadSimple weight="regular" />
            {t("download")}
          </Button>
        </div>
      );
    default:
      return preview satisfies never;
  }
}
