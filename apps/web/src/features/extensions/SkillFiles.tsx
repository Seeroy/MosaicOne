"use client";

import type { AgentSkill } from "@mosaic/api-client";
import { useFormatter, useTranslations } from "next-intl";

export function SkillFiles({ files }: { files: AgentSkill["files"] }) {
  const t = useTranslations("extensions.skill");
  const format = useFormatter();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("files", { count: files.length })}</h3>
      <ul className="border-border rounded-control divide-border max-h-48 divide-y overflow-y-auto border">
        {files.map((file) => (
          <li key={file.path} className="flex items-center gap-3 px-3 py-1.5 font-mono text-xs">
            <span className="min-w-0 flex-1 break-all">{file.path}</span>
            <span className="text-meta tabular-nums">
              {format.number(Math.max(1, Math.round(file.size / 1024)), {
                style: "unit",
                unit: "kilobyte",
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
