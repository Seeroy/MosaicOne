"use client";

import { QrCode } from "@mosaic/ui/components/qr-code";
import { CopyButton } from "@/shared/copy/CopyButton";

export function InviteLink({
  title,
  hint,
  link,
  qrLabel,
}: {
  title: string;
  hint: string;
  link: string;
  qrLabel: string;
}) {
  return (
    <section className="bg-surface-warm rounded-card flex flex-col items-center gap-3 p-4 sm:flex-row sm:items-start">
      <QrCode value={link} label={qrLabel} className="size-32 shrink-0" />
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-muted-foreground text-xs">{hint}</p>
        <div className="flex items-center gap-1">
          <code className="bg-surface-solid rounded-small min-w-0 flex-1 truncate px-3 py-2 font-mono text-xs">
            {link}
          </code>
          <CopyButton text={link} />
        </div>
      </div>
    </section>
  );
}
