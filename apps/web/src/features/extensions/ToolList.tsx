"use client";

import type { McpServer } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { useTranslations } from "next-intl";

const KIND_VARIANT = {
  read: "outline",
  write: "secondary",
  destructive: "destructive",
} as const;

export function ToolList({ tools }: { tools: McpServer["tools"] }) {
  const t = useTranslations("extensions.server");
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("tools", { count: tools.length })}</h3>
      {tools.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("noTools")}</p>
      ) : (
        <ul className="border-border rounded-control divide-border max-h-64 divide-y overflow-y-auto border">
          {tools.map((tool) => (
            <li key={tool.exposed} className="flex items-start gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs break-all">{tool.name}</p>
                <p className="text-muted-foreground line-clamp-2 text-[13px]">{tool.description}</p>
              </div>
              <Badge variant={KIND_VARIANT[tool.kind]}>{t(`kinds.${tool.kind}`)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
