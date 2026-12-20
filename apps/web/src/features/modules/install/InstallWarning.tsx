import { Warning } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** A caution about a package before it goes in, with room for the answer it needs */
export function InstallWarning({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="rounded-small border-warn/40 bg-warn/8 flex flex-col gap-1 border p-3 text-sm">
      <p className="flex gap-2">
        <Warning weight="duotone" className="text-warn mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {text}
      </p>
      {children}
    </div>
  );
}
