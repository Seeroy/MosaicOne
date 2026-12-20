"use client";

import type { UiNode } from "@mosaic/renderer";
import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import { useLastOpened } from "@mosaic/sdk/frontend";
import { useLocale } from "next-intl";
import { AskedDraft } from "@/shared/modules/AskedDraft";
import { PinnedSurface } from "./PinnedSurface";
import { useCoreViewButtons } from "./useCoreViewButtons";

export function CorePinnedView({ title, node }: { title: string; node: UiNode }) {
  const locale = useLocale();
  const buttons = useCoreViewButtons();
  // a leaving sheet still draws its content
  const last = useLastOpened(buttons.asked);
  return (
    <>
      <PinnedSurface
        title={title}
        node={node}
        locale={locale}
        onAction={buttons.press}
        onNavigate={buttons.navigate}
      />
      <Dialog open={buttons.asked !== null} onOpenChange={(open) => !open && buttons.settle()}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          {last && (
            <AskedDraft key={last.opening} initial={last.value} onDecided={buttons.settle} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
