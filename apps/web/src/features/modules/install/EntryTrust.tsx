"use client";

import type { ModulePackageReview } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Lock, ShieldCheck } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { ConsentCheck } from "./ConsentCheck";
import type { Choice } from "./model.ts";

/** An install never raises the level itself: "trusted" is the separate promotion, asked right after it */
export function EntryTrust({
  review,
  name,
  choice,
  onChoose,
}: {
  review: ModulePackageReview;
  name: string;
  choice: Choice;
  onChoose: (change: Partial<Choice>) => void;
}) {
  const t = useTranslations("modules.install");
  const trust = useTranslations("modules.trust");
  if (review.trust !== "isolated") return null;
  return (
    <div className="flex flex-col gap-2">
      <Segmented
        label={t("level", { name })}
        value={choice.trusted ? "trusted" : "isolated"}
        onChange={(value) => onChoose({ trusted: value === "trusted" })}
        options={[
          { value: "isolated", label: trust("isolated"), icon: Lock },
          { value: "trusted", label: t("trusted"), icon: ShieldCheck },
        ]}
      />
      {choice.trusted && review.signature === "signed" && (
        <p className="text-muted-foreground text-sm">{trust("hint")}</p>
      )}
      {choice.trusted && review.signature !== "signed" && (
        <ConsentCheck
          warning={trust("hint")}
          label={trust("anyway")}
          checked={choice.confirmTrustUnsigned}
          onChange={(confirmTrustUnsigned) => onChoose({ confirmTrustUnsigned })}
        />
      )}
    </div>
  );
}
