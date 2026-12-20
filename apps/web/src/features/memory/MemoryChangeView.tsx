"use client";

import { getMemoryChangeOptions } from "@mosaic/api-client";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import { CircleNotch, FileText } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DiffView } from "@/features/artifacts/DiffView";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

/** The two texts of one memory call side by side, with the way to the file itself */
export function MemoryChangeView({ toolCallId }: { toolCallId: string }) {
  const t = useTranslations("memory.change");
  // a proposal is compared with the file as it is now, so it is never kept
  const query = useQuery({ ...getMemoryChangeOptions({ path: { toolCallId } }), staleTime: 0 });
  if (query.isError) return <ProblemNotice problem={toProblem(query.error)} />;
  if (!query.data)
    return (
      <CircleNotch
        className="text-muted-foreground mx-auto my-10 size-5 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
    );
  const { path, state, before, after, exists } = query.data;
  const done = state === "done";
  return (
    <>
      <p className="text-meta font-mono text-xs break-all">{path}</p>
      <div className="border-border rounded-control flex min-h-0 flex-col overflow-hidden border">
        <DiffView
          before={before}
          after={after}
          beforeLabel={done ? t("before") : t("now")}
          afterLabel={done ? t("after") : t("proposed")}
        />
      </div>
      {exists && (
        <Link
          href={`/memory?file=${encodeURIComponent(path)}`}
          className={buttonVariants({ variant: "ghost", size: "sm", className: "self-start" })}
        >
          <FileText weight="duotone" aria-hidden="true" />
          {t("openFile")}
        </Link>
      )}
    </>
  );
}
