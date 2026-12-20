"use client";

import { EncryptionKeyPanel } from "../security/EncryptionKeyPanel";
import { TotpPanel } from "../security/TotpPanel";

export function SecurityStep() {
  return (
    <div className="flex flex-col gap-5">
      <TotpPanel />
      <EncryptionKeyPanel />
    </div>
  );
}
