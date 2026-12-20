"use client";

import { listAiProvidersOptions, listAiRolesOptions } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { NotAllowedNote } from "@/shared/rights/NotAllowedNote";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { NoProviders } from "./NoProviders";
import { RoleList } from "./RoleList";
import { RolePanel } from "./RolePanel";
import { ROLE_KEYS, ROLES } from "./roles.ts";

/** The roles on the left, the model of the chosen one on the right */
export function ModelsScreen() {
  const t = useTranslations("aiSettings.roles");
  const providers = useQuery(listAiProvidersOptions());
  const roles = useQuery(listAiRolesOptions());
  const mine = useMyRights();
  const ownKeys = mine?.rights.ownAiKeys === true;
  const [chosen, setChosen] = useQueryState(
    "role",
    parseAsStringLiteral(ROLE_KEYS).withDefault("chat"),
  );
  const assigned = roles.data?.roles ?? [];
  // without keys of their own a person only has the roles the administrator shares
  const shown = ROLES.filter(
    ({ key }) => ownKeys || assigned.some((current) => current.role === key),
  );
  const role = shown.find(({ key }) => key === chosen) ?? shown[0];

  return (
    <SettingsPage subtitle={t("subtitle")}>
      <FailureNotice error={providers.error ?? roles.error} />
      {mine && !ownKeys && roles.data && shown.length === 0 && (
        <NotAllowedNote code="AI_OWN_KEYS_NOT_ALLOWED" />
      )}
      {ownKeys && providers.data?.providers.length === 0 && <NoProviders />}
      {(providers.data?.providers.length ?? 0) > 0 && roles.data && role && (
        <Card className="shrink-0 gap-0 p-0 md:flex-row">
          <RoleList
            roles={shown}
            assigned={assigned}
            chosen={role.key}
            onChoose={(key) => void setChosen(key)}
          />
          <RolePanel
            key={role.key}
            role={role.key}
            current={assigned.find((current) => current.role === role.key)}
          />
        </Card>
      )}
    </SettingsPage>
  );
}
