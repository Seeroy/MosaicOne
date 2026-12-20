"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { CircleNotch, FileZip } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { BlockNotice } from "./BlockNotice";
import { EntryBadges } from "./EntryBadges";
import { type Choice, type Entry, NO_CHOICE } from "./model.ts";
import { OutcomeLine } from "./OutcomeLine";
import type { InstallBatch } from "./useInstallBatch.ts";
import { ReviewDetails } from "./ReviewDetails";

export function BatchEntry({
  entry,
  batch,
  nameOf,
}: {
  entry: Entry;
  batch: InstallBatch;
  nameOf: (moduleId: string) => string;
}) {
  const t = useTranslations("modules.install");
  const locale = useLanguage();
  const id = useId();
  if (entry.kind !== "ready") {
    return (
      <li className="bg-card rounded-card shadow-card flex flex-col gap-2 p-4">
        <p className="flex items-center gap-2 text-sm">
          {entry.kind === "reading" ? (
            <CircleNotch
              weight="bold"
              className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <FileZip weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0 truncate font-mono text-xs">{entry.fileName}</span>
          {entry.kind === "reading" && <span className="sr-only">{t("checking")}</span>}
        </p>
        {entry.kind === "rejected" && <ProblemNotice problem={entry.problem} />}
      </li>
    );
  }

  const { review } = entry;
  const name = review.name[locale];
  const choice = batch.choices.get(entry.key) ?? NO_CHOICE;
  const outcome = batch.outcomes.get(entry.key);
  const duplicate = batch.duplicates.has(entry.key);
  const block = choice.included ? batch.plan.blocked.get(entry.key) : undefined;
  const choosing = batch.phase === "choosing";
  const sibling = batch.entries.some(
    (other) =>
      other.key !== entry.key &&
      other.kind === "ready" &&
      other.review.moduleId === review.moduleId &&
      !batch.duplicates.has(other.key),
  );
  return (
    <li className="bg-card rounded-card shadow-card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        {choosing && !duplicate && (
          <Checkbox
            className="mt-1"
            checked={choice.included}
            onCheckedChange={(next) => batch.choose(entry.key, { included: next === true })}
            aria-labelledby={id}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 id={id} className="text-[15px] font-semibold break-words">
            {name}{" "}
            <span className="text-meta font-mono text-xs font-normal">v{review.version}</span>
          </h3>
          <p className="text-meta truncate font-mono text-xs">{entry.fileName}</p>
        </div>
      </div>
      {!outcome && <EntryBadges review={review} />}
      {outcome && <OutcomeLine outcome={outcome} nameOf={nameOf} />}
      {!outcome && duplicate && <p className="text-muted-foreground text-sm">{t("duplicate")}</p>}
      {!outcome && !duplicate && !choice.included && (
        <p className="text-muted-foreground text-sm">{t(sibling ? "otherVersion" : "leftOut")}</p>
      )}
      {!outcome && block && <BlockNotice block={block} engine={review.engine} nameOf={nameOf} />}
      {choosing && choice.included && !block && (
        <ReviewDetails
          entry={entry}
          name={name}
          choice={choice}
          onChoose={(change: Partial<Choice>) => batch.choose(entry.key, change)}
        />
      )}
    </li>
  );
}
