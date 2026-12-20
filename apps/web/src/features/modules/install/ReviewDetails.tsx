"use client";

import { useTranslations } from "next-intl";
import { ConsentCheck } from "./ConsentCheck";
import { widens } from "./consents.ts";
import { EntryPermissions } from "./EntryPermissions";
import { EntryTrust } from "./EntryTrust";
import type { Choice, ReadyEntry } from "./model.ts";
import { changeOf } from "./versions.ts";

/** Everything the owner reads and answers before a ticked package is installed */
export function ReviewDetails({
  entry,
  name,
  choice,
  onChoose,
}: {
  entry: ReadyEntry;
  name: string;
  choice: Choice;
  onChoose: (change: Partial<Choice>) => void;
}) {
  const t = useTranslations("modules.install");
  const { review } = entry;
  const change = changeOf(review);
  return (
    <>
      {(change === "same" || change === "older") && (
        <p className="text-muted-foreground text-sm">{t(`changeHint.${change}`)}</p>
      )}
      <EntryPermissions review={review} />
      {review.signatureConcern !== null && (
        <ConsentCheck
          warning={t(`concern.${review.signatureConcern}`)}
          label={t("confirmUnsigned")}
          checked={choice.confirmUnsigned}
          onChange={(confirmUnsigned) => onChoose({ confirmUnsigned })}
        />
      )}
      {widens(review) && (
        <ConsentCheck
          warning={t("widened", { from: review.installedVersion ?? "", to: review.version })}
          label={t("allow")}
          checked={choice.confirmPermissions}
          onChange={(confirmPermissions) => onChoose({ confirmPermissions })}
        />
      )}
      <EntryTrust review={review} name={name} choice={choice} onChoose={onChoose} />
    </>
  );
}
