"use client";

import { useLastOpened } from "@mosaic/sdk/frontend";
import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import { AskedDraft } from "@/shared/modules/AskedDraft";
import { asked, useAsked } from "./asked-store.ts";

export function AskedDraftDialog() {
  const draft = useAsked();
  // a leaving sheet still draws its content
  const last = useLastOpened(draft);
  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && asked.set(null)}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        {last && (
          <AskedDraft key={last.opening} initial={last.value} onDecided={() => asked.set(null)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
