"use client";

import { useTranslations } from "next-intl";
import { ConsentCheck } from "./ConsentCheck";
import type { InstallBatch } from "./useInstallBatch.ts";

/** One yes for every package of a batch */
export function AgreeToAll({ batch }: { batch: InstallBatch }) {
  const t = useTranslations("modules.install.agreeAll");
  if (batch.phase !== "choosing" || batch.ready < 2) return null;
  return (
    <ConsentCheck
      warning={t("warning")}
      label={t("label", { count: batch.ready })}
      checked={batch.allAgreed}
      onChange={batch.agreeToAll}
    />
  );
}
