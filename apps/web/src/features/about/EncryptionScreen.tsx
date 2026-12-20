"use client";

import { EncryptionKeyPanel } from "@/features/security/EncryptionKeyPanel";
import { SettingsPage } from "@/features/settings/SettingsPage";

export function EncryptionScreen() {
  return (
    <SettingsPage>
      <EncryptionKeyPanel />
    </SettingsPage>
  );
}
