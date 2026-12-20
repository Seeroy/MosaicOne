"use client";

import { Check, Copy, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const SHOWN_MS = 1800;

export function CopyButton({ text }: { text: string }) {
  const t = useTranslations("chat.copy");
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async (): Promise<void> => {
    try {
      // absent outside a secure context, where the call below throws as well
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
  };

  const label = t(state === "idle" ? "action" : state);
  const Glyph = state === "done" ? Check : state === "failed" ? WarningCircle : Copy;
  return (
    <>
      <Tooltip content={label}>
        <Button variant="ghost" size="icon-sm" aria-label={t("action")} onClick={() => void copy()}>
          <Glyph
            key={state}
            weight={state === "done" ? "bold" : "regular"}
            className="animate-in zoom-in-50 motion-reduce:animate-none"
          />
        </Button>
      </Tooltip>
      <span className="sr-only" role="status">
        {state === "idle" ? "" : label}
      </span>
      {state === "failed" && <span className="text-danger text-xs">{label}</span>}
    </>
  );
}
