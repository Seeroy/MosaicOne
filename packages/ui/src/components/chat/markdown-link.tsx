"use client";

import { appLinkPath } from "@mosaic/renderer";
import { createContext, type ReactNode, useContext } from "react";

/** Opens a screen of the app without a reload; without it a link of the app is a plain anchor */
export const MarkdownNavigationContext = createContext<((path: string) => void) | null>(null);

const LINK_CLASS = "text-accent-text underline underline-offset-4";

/** A record of the hub opens in place, any other address in a new tab without the referrer */
export function MarkdownLink({
  href,
  children,
}: {
  href?: string | undefined;
  children: ReactNode;
}) {
  const navigate = useContext(MarkdownNavigationContext);
  const path = href === undefined ? null : appLinkPath(href);
  if (path === null)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={LINK_CLASS}>
        {children}
      </a>
    );
  return (
    <a
      href={path}
      onClick={(event) => {
        if (!navigate || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        navigate(path);
      }}
      className={LINK_CLASS}
    >
      {children}
    </a>
  );
}
