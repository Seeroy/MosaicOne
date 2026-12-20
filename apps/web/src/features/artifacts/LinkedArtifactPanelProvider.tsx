"use client";

import { useOpenItem } from "@/shared/navigation/useOpenItem";
import type { ReactNode } from "react";
import { type ArtifactPanelApi, Context } from "./ArtifactPanelContext";

/** `?open=<id>` gives an artifact a link and makes Back close it */
export function LinkedArtifactPanelProvider({ children }: { children: ReactNode }) {
  const item = useOpenItem("open");
  const api: ArtifactPanelApi = { openId: item.id, open: item.open, close: item.close };
  return <Context value={api}>{children}</Context>;
}
