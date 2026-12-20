"use client";

import { ArtifactPanelProvider } from "@/features/artifacts/ArtifactPanelContext";
import type { ScreenContext } from "@/features/shell/useScreenContext.ts";
import { ChatWithPanel } from "./ChatWithPanel.tsx";

export interface ChatProps {
  conversationId: string;
  /** set in the side panel: screen context sent to the agent */
  screen?: ScreenContext | null | undefined;
}

export function ChatScreen({ conversationId, screen }: ChatProps) {
  return (
    <ArtifactPanelProvider key={conversationId}>
      <ChatWithPanel conversationId={conversationId} screen={screen} />
    </ArtifactPanelProvider>
  );
}
