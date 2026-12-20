"use client";

import type { AuditEntry } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { CaretRight } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { AuditChanges } from "./AuditChanges";

/** The changed fields of an entry, folded until asked for */
export function AuditChangesToggle({ changes }: { changes: AuditEntry["changes"] }) {
  const t = useTranslations("audit");
  const [open, setOpen] = useState(false);
  const id = useId();
  if (changes.length === 0) return null;
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="text-accent-text rounded-small focus-visible:ring-ring inline-flex items-center gap-1 py-0.5 text-xs font-medium outline-none focus-visible:ring-2"
      >
        <CaretRight
          weight="bold"
          className={cn(
            "size-3 transition-transform motion-reduce:transition-none",
            open && "rotate-90",
          )}
          aria-hidden="true"
        />
        {t(open ? "hideChanges" : "showChanges")}
      </button>
      <div id={id} hidden={!open} className="w-full">
        {open && <AuditChanges changes={changes} />}
      </div>
    </>
  );
}
