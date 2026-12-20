"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useEffect, useMemo, useRef } from "react";
import { SANDBOX_ATTRIBUTES, sandboxDocument, themeVariables } from "@/features/artifacts/sandbox";
import { createPageBridge, isConnect } from "./bridge";
import { type PageGrantOf, pageBackend } from "./page-backend";
import { newNonce, pageScript } from "./page-script";

/** A new page, version or consent gets a new iframe, so nothing leaks from the previous document */
export function PageFrame({
  artifactId,
  source,
  title,
  grant = null,
  restart = 0,
  onOutdated,
  className,
}: {
  artifactId: string;
  source: string;
  title: string;
  grant?: PageGrantOf | null;
  /** a new number starts the page over */
  restart?: number;
  /** the consent of this frame no longer holds */
  onOutdated?: () => void;
  className?: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const outdated = useRef(onOutdated);
  outdated.current = onOutdated;
  const granted = useRef(grant);
  granted.current = grant;
  const consent = grant ? JSON.stringify([grant.widgetId, grant.versionId, grant.names]) : "";
  const nonce = useMemo(newNonce, [artifactId, source, consent, restart]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const allowed = granted.current;
    const bridge = createPageBridge({
      backend: pageBackend(artifactId, allowed, () => outdated.current?.()),
      allowed: new Set(allowed?.names ?? []),
    });
    let port: MessagePort | null = null;
    const connect = (event: MessageEvent): void => {
      if (port || !isConnect(event, element.contentWindow, nonce)) return;
      const given = event.ports[0];
      if (!given) return;
      port = given;
      const answer = async (message: MessageEvent): Promise<void> => {
        const reply = await bridge(message.data);
        // a port has no target origin, it already leads to this one frame
        // oxlint-disable-next-line unicorn/require-post-message-target-origin
        if (reply !== null) given.postMessage(reply);
      };
      given.addEventListener("message", (message) => void answer(message));
      given.start();
    };
    window.addEventListener("message", connect);
    // set only now, so the first page message cannot arrive before the listener
    element.srcdoc = sandboxDocument(source, "html", themeVariables(), pageScript(nonce));
    return () => {
      window.removeEventListener("message", connect);
      port?.close();
    };
  }, [artifactId, source, nonce]);

  return (
    <iframe
      key={nonce}
      ref={frame}
      title={title}
      sandbox={SANDBOX_ATTRIBUTES}
      referrerPolicy="no-referrer"
      // a page made for a white background stays readable in the dark theme
      className={cn("w-full flex-1 border-0 bg-white", className)}
    />
  );
}
