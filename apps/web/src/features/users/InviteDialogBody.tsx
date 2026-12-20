"use client";

import type { CreatedInvite } from "@mosaic/api-client";
import { useState } from "react";
import { InviteForm } from "./InviteForm";
import { InviteResult } from "./InviteResult";

export function InviteDialogBody({ onClose }: { onClose: () => void }) {
  const [made, setMade] = useState<CreatedInvite | null>(null);
  return made ? (
    <InviteResult made={made} onClose={onClose} />
  ) : (
    <InviteForm onMade={setMade} onCancel={onClose} />
  );
}
