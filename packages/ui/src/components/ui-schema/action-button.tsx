"use client";

import type { ButtonNode } from "@mosaic/renderer";
import { Button } from "@mosaic/ui/components/ui/button";
import { useContext, useState } from "react";
import { OptionsContext } from "./options.ts";

export function ActionButton({ node, compact = false }: { node: ButtonNode; compact?: boolean }) {
  const { onAction } = useContext(OptionsContext);
  const [busy, setBusy] = useState(false);
  const variant =
    node.variant === "primary" ? "primary" : node.variant === "danger" ? "destructive" : "ghost";
  const run = async (): Promise<void> => {
    if (!onAction) return;
    setBusy(true);
    try {
      await onAction(node.action);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      size={compact ? "sm" : "default"}
      variant={node.variant === undefined ? "secondary" : variant}
      loading={busy}
      disabled={!onAction}
      onClick={() => void run()}
    >
      {node.label}
    </Button>
  );
}
