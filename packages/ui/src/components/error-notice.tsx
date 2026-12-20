"use client";

import { WarningCircle } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";
import { Disclosure } from "@mosaic/ui/components/disclosure";

export interface ErrorNoticeProps {
  /** what happened */
  title: string;
  /** why it happened */
  explanation: string;
  /** what to do, one sentence under the explanation */
  hint?: string;
  /** the button label, a short verb */
  action?: ReactNode;
  onAction?: () => void;
  /** folded under "Details": code in mono, request id, anything already redacted */
  details?: {
    label: string;
    code: string;
    /** what the server said beyond the code, already redacted */
    detail?: string | undefined;
    requestId?: string | undefined;
    requestIdLabel: string;
  };
  className?: string;
}

/** only the icon, border and a faint tint are red, the card is never filled */
export function ErrorNotice({
  title,
  explanation,
  hint,
  action,
  onAction,
  details,
  className,
}: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex gap-3 rounded-control border p-4",
        "border-[color-mix(in_oklab,var(--danger)_40%,transparent)] bg-[color-mix(in_oklab,var(--danger)_6%,transparent)]",
        className,
      )}
    >
      <WarningCircle weight="duotone" className="text-danger mt-0.5 size-5 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-muted-foreground text-[13px] leading-relaxed">{explanation}</p>
        {hint !== undefined && <p className="text-[13px] leading-relaxed font-medium">{hint}</p>}
        {action !== undefined && onAction !== undefined && (
          <button
            type="button"
            onClick={onAction}
            className="border-border bg-surface-warm hover:bg-surface-solid focus-visible:ring-ring mt-2 h-9 self-start rounded-control border px-3.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2"
          >
            {action}
          </button>
        )}
        {details && (
          <Disclosure
            title={details.label}
            className="text-muted-foreground mt-1 text-xs"
            titleClassName="hover:text-foreground"
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-[12px]">
              <dt className="text-meta">code</dt>
              <dd className="text-foreground break-all">{details.code}</dd>
              {details.detail !== undefined && (
                <>
                  <dt className="text-meta">detail</dt>
                  <dd className="text-foreground break-words">{details.detail}</dd>
                </>
              )}
              {details.requestId !== undefined && (
                <>
                  <dt className="text-meta">{details.requestIdLabel}</dt>
                  <dd className="text-foreground break-all">{details.requestId}</dd>
                </>
              )}
            </dl>
          </Disclosure>
        )}
      </div>
    </div>
  );
}
