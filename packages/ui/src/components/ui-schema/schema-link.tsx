"use client";

import { useContext } from "react";
import { OptionsContext } from "./options.ts";
import { isSafeLink } from "./safe-link.ts";

export function SchemaLink({ label, to }: { label: string; to: string }) {
  const { onNavigate } = useContext(OptionsContext);
  if (!isSafeLink(to)) return <span className="text-muted-foreground text-sm">{label}</span>;
  const internal = to.startsWith("/");
  return (
    <a
      href={to}
      {...(internal ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
      onClick={(event) => {
        if (internal && onNavigate && !event.metaKey && !event.ctrlKey) {
          event.preventDefault();
          onNavigate(to);
        }
      }}
      className="text-accent-text rounded-small text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
    </a>
  );
}
