"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { ShieldCheck, User } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { AdminAudit } from "./AdminAudit";
import { OwnAudit } from "./OwnAudit";

/** Own actions, and for the administrator also what administrators did to accounts and the hub */
export function AuditScreen() {
  const t = useTranslations("audit.whose");
  const administrator = useIsAdministrator() === true;
  const [whose, setWhose] = useQueryState(
    "whose",
    parseAsStringLiteral(["own", "administrators"]).withDefault("own"),
  );
  const switcher = administrator && (
    <Segmented
      label={t("label")}
      value={whose}
      onChange={(next) => void setWhose(next)}
      options={[
        { value: "own", icon: User, label: t("own") },
        { value: "administrators", icon: ShieldCheck, label: t("administrators") },
      ]}
    />
  );
  return administrator && whose === "administrators" ? (
    <AdminAudit switcher={switcher} />
  ) : (
    <OwnAudit switcher={switcher} />
  );
}
