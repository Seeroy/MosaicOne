"use client";

import {
  CheckCircle,
  CircleNotch,
  Clock,
  Hourglass,
  MinusCircle,
  Warning,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { cn } from "@mosaic/ui/lib/utils";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { Outcome } from "./model.ts";

interface Line {
  icon: Icon;
  words: string;
  tone: string;
  spins?: boolean;
}

export function OutcomeLine({
  outcome,
  nameOf,
}: {
  outcome: Outcome;
  nameOf: (moduleId: string) => string;
}) {
  const t = useTranslations("modules.install.outcome");
  const line = (): Line => {
    switch (outcome.kind) {
      case "waiting":
        return { icon: Hourglass, words: t("waiting"), tone: "text-muted-foreground" };
      case "installing":
        return { icon: CircleNotch, words: t("installing"), tone: "", spins: true };
      case "stopped":
        return { icon: MinusCircle, words: t("stopped"), tone: "text-muted-foreground" };
      case "skipped":
        return {
          icon: MinusCircle,
          words: t("skipped", { module: nameOf(outcome.because) }),
          tone: "text-warn",
        };
      case "failed":
        return { icon: Warning, words: t("failed"), tone: "text-danger" };
      case "installed": {
        if (outcome.module.status === "error") {
          return { icon: Warning, words: t("notStarted"), tone: "text-warn" };
        }
        const { kind } = outcome.promotion;
        switch (kind) {
          case "none":
            return {
              icon: CheckCircle,
              words: t(outcome.module.official ? "official" : "installed"),
              tone: "text-success",
            };
          case "promoting":
            return { icon: CircleNotch, words: t("promoting"), tone: "", spins: true };
          case "trusted":
            return { icon: CheckCircle, words: t("trusted"), tone: "text-success" };
          case "telegram":
            return { icon: Clock, words: t("telegram"), tone: "text-warn" };
          case "failed":
            return { icon: Warning, words: t("trustFailed"), tone: "text-warn" };
          default:
            return kind satisfies never;
        }
      }
      default:
        return outcome satisfies never;
    }
  };
  const { icon: Mark, words, tone, spins = false } = line();
  const problem =
    outcome.kind === "failed"
      ? outcome.problem
      : outcome.kind === "installed" && outcome.promotion.kind === "failed"
        ? outcome.promotion.problem
        : null;
  const grants = outcome.kind === "installed" ? outcome.grants : null;
  return (
    <div className="flex flex-col gap-2">
      <p role="status" className="flex items-start gap-2 text-sm">
        <Mark
          weight="duotone"
          className={cn(
            "mt-0.5 size-4 shrink-0",
            tone,
            spins && "animate-spin motion-reduce:animate-none",
          )}
          aria-hidden="true"
        />
        {words}
      </p>
      {problem && <ProblemNotice problem={problem} />}
      {grants?.kind === "given" && <p className="text-muted-foreground text-sm">{t("granted")}</p>}
      {grants?.kind === "failed" && (
        <>
          <p className="text-warn text-sm">{t("grantFailed")}</p>
          <ProblemNotice problem={grants.problem} />
        </>
      )}
    </div>
  );
}
