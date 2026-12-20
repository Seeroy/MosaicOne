"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import type { ReactNode } from "react";

export function Kpi({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string | undefined;
}) {
  return (
    <Card className="min-w-0 gap-1 p-4">
      <span className="text-meta text-[11px] font-semibold tracking-wide uppercase">{label}</span>
      <span className="font-mono text-2xl font-medium tracking-tight tabular-nums">{value}</span>
      {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
    </Card>
  );
}
