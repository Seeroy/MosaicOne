"use client";

import { Page } from "@mosaic/ui/components/page";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

/** for an address typed or kept from before: the screen says why there is nothing to show */
export function AdminRequired() {
  return (
    <Page>
      <ProblemNotice problem={{ code: "ADMIN_REQUIRED" }} />
    </Page>
  );
}
