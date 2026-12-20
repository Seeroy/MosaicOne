"use client";

import { createContext, type ReactNode, useContext, useMemo, useState } from "react";

export interface ArtifactPanelApi {
  /** the artifact shown in the panel, null while it is closed */
  openId: string | null;
  open(id: string): void;
  close(): void;
}

export const Context = createContext<ArtifactPanelApi | null>(null);

/** Lets a card anywhere below open the panel without props */
export function ArtifactPanelProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const api = useMemo<ArtifactPanelApi>(
    () => ({ openId, open: setOpenId, close: () => setOpenId(null) }),
    [openId],
  );
  return <Context value={api}>{children}</Context>;
}

/** null outside a provider: a card there falls back to a link to the library */
export const useArtifactPanel = (): ArtifactPanelApi | null => useContext(Context);
