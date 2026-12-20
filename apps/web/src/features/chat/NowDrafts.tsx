"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useDrafts, canSaveAtOnce } from "../drafts/useDrafts";
import { NowHeading } from "./NowHeading";

export function NowDrafts() {
  const t = useTranslations("chat.now");
  const state = useDrafts();
  const writes = state.drafts.filter(canSaveAtOnce).map((draft) => draft.call.id);
  if (state.drafts.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <NowHeading title={t("drafts")} count={state.drafts.length} />
      <div className="border-primary rounded-card flex flex-col items-start gap-2 border border-dashed p-3">
        <p className="text-sm">{t("waiting", { n: state.drafts.length })}</p>
        {writes.length > 0 && (
          <Button
            variant="primary"
            size="sm"
            loading={state.busy.length > 0}
            onClick={() => void state.decide(writes, true)}
          >
            <Check weight="bold" aria-hidden="true" />
            {t("saveAll")}
          </Button>
        )}
      </div>
      {state.problem && <ProblemNotice problem={state.problem} />}
    </section>
  );
}
