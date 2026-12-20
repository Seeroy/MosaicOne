"use client";

import type { ShareButtonProps } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { ShareNetwork } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useContext, useState } from "react";
import { ModuleSlugContext } from "@/features/links/module-slug";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { ShareDialog } from "./ShareDialog";

/** `ShareButton` of a module screen: the module names the kind and the thing, the hub does the rest */
export function ModuleShare({ kind, id, title, writable }: ShareButtonProps) {
  const t = useTranslations("sharing");
  const space = useContext(ModuleSlugContext);
  const mine = useMyRights();
  const [open, setOpen] = useState(false);
  // the api refuses on its own, this only keeps a button from leading nowhere
  if (!space || mine?.rights.sharing === false) return null;
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <ShareNetwork weight="bold" aria-hidden="true" />
        {t("dialog.button")}
      </Button>
      <ShareDialog
        target={{ space, kind, id, title, writable }}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
