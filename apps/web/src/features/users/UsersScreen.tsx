"use client";

import { getRegistrationOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { UserPlus } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AccountList } from "./AccountList";
import { AccountSummary } from "./AccountSummary";
import { InviteDialog } from "./InviteDialog";
import { InviteList } from "./InviteList";
import { RegistrationPanel } from "./RegistrationPanel";
import { ProfileList } from "./rights/ProfileList";

export function UsersScreen() {
  const t = useTranslations("users");
  const registration = useQuery(getRegistrationOptions());
  const [inviting, setInviting] = useState(false);
  const data = registration.data;
  const ready = data?.mode === "invite" && data.bot;
  // why the button does nothing, said next to it
  const reason = data === undefined || ready ? null : data.bot ? "closed" : "botOff";

  return (
    <SettingsPage
      subtitle={t("subtitle")}
      actions={
        <div className="flex flex-col items-end gap-1">
          <Button variant="primary" disabled={!ready} onClick={() => setInviting(true)}>
            <UserPlus weight="bold" aria-hidden="true" />
            {t("invite.action")}
          </Button>
          {reason && (
            <p className="text-meta max-w-56 text-right text-xs">{t(`invite.${reason}`)}</p>
          )}
        </div>
      }
    >
      <AccountSummary />
      <RegistrationPanel />
      <AccountList />
      <ProfileList />
      <InviteList />
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </SettingsPage>
  );
}
