"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { PageFrame } from "../pages/PageFrame";
import { sandboxDocument, themeVariables, SANDBOX_ATTRIBUTES } from "./sandbox";

/** Runs in the sandbox: scripts allowed, no app origin and no network */
export function SandboxFrame({
  artifactId,
  source,
  kind,
  title,
  trashed,
}: {
  artifactId: string;
  source: string;
  kind: "html" | "svg";
  title: string;
  trashed: boolean;
}) {
  const t = useTranslations("artifacts.panel");
  const doc = useMemo(() => sandboxDocument(source, kind, themeVariables()), [source, kind]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {kind === "html" && !trashed ? (
        // in the panel a page keeps its own storage and sees no hub data
        <PageFrame artifactId={artifactId} source={source} title={title} className="min-h-0" />
      ) : (
        <iframe
          title={title}
          sandbox={SANDBOX_ATTRIBUTES}
          srcDoc={doc}
          referrerPolicy="no-referrer"
          // a page made for a white background stays readable in the dark theme
          className="min-h-0 w-full flex-1 border-0 bg-white"
        />
      )}
      <p className="text-meta border-border border-t px-3 py-1.5 font-mono text-[11px]">
        {t("sandbox")}
      </p>
    </div>
  );
}
