"use client";

import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { Button } from "@mosaic/ui/components/ui/button";
import { Check, Copy } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";

const SHOWN_MS = 1800;

/** without a secure context the copy button stays as it was */
export function CodeBlock({ children }: { children: ReactNode }) {
  const texts = useUiTexts();
  const code = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code.current?.textContent ?? "");
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="group/code relative">
      <pre
        ref={code}
        className="bg-surface-warm border-border rounded-control overflow-x-auto border p-3.5 pr-12"
      >
        {children}
      </pre>
      <Button
        variant="ghost"
        size="icon-sm"
        className="bg-surface-warm absolute top-1.5 right-1.5 opacity-0 group-hover/code:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
        aria-label={copied ? texts.copied : texts.copy}
        onClick={() => void copy()}
      >
        {copied ? <Check weight="bold" /> : <Copy />}
      </Button>
      <span className="sr-only" role="status">
        {copied ? texts.copied : ""}
      </span>
    </div>
  );
}
