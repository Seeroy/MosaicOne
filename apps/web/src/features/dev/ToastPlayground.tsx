"use client";

import { ArrowUUpLeft } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useToast } from "@/shared/toast/useToast";

/** For checking toast position, motion and focus by hand */
export function ToastPlayground() {
  const t = useTranslations("devToasts");
  const toast = useToast();
  const [undone, setUndone] = useState(0);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6 px-5 py-8">
        <header className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground text-[15px]">{t("subtitle")}</p>
        </header>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => toast.show(t("plain"))}>
            {t("showPlain")}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              toast.show(t("deleted"), {
                label: t("undo"),
                icon: ArrowUUpLeft,
                onClick: () => setUndone((n) => n + 1),
              })
            }
          >
            {t("showUndo")}
          </Button>
          <Button variant="outline" onClick={() => toast.show(t("long"))}>
            {t("showLong")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              for (let i = 1; i <= 5; i += 1) toast.show(t("numbered", { n: i }));
            }}
          >
            {t("showMany")}
          </Button>
        </div>

        <p role="status" className="text-sm">
          {t("undone", { count: undone })}
        </p>
        <p className="text-meta text-xs">{t("hint")}</p>
      </div>
    </div>
  );
}
