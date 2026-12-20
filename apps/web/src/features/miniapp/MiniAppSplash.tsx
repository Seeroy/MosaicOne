"use client";

import { LogoMark } from "@mosaic/ui/components/logo";

export function MiniAppSplash({ label }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3" role="status">
      <LogoMark className="size-14" />
      {label && <p className="text-muted-foreground text-sm">{label}</p>}
    </div>
  );
}
