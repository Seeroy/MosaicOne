"use client";

import { Prohibit } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { Block } from "./plan.ts";

/** Why a ticked package cannot go in, and what to do about it */
export function BlockNotice({
  block,
  engine,
  nameOf,
}: {
  block: Block;
  /** the `engines.mosaic` range of the package */
  engine: string;
  nameOf: (moduleId: string) => string;
}) {
  const t = useTranslations("modules.install.blocked");
  const words = (): string => {
    switch (block.kind) {
      case "engine":
        return t("engine", { range: engine });
      case "missing":
        return t(block.reason, {
          module: nameOf(block.moduleId),
          range: block.range,
          found: block.found ?? "",
        });
      case "cycle":
        return t("cycle", { modules: block.modules.map(nameOf).join(", ") });
      case "dependency":
        return t("dependency", { module: nameOf(block.moduleId) });
      default:
        return block satisfies never;
    }
  };
  return (
    <p role="status" className="bg-surface-warm rounded-small flex gap-2 p-3 text-sm">
      <Prohibit
        weight="duotone"
        className="text-danger mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      <span>
        <span className="block font-medium">{t("title")}</span>
        {words()}
      </span>
    </p>
  );
}
