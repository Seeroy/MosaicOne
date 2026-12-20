"use client";

import { useBackButton } from "@/shared/telegram/useMiniApp";
import { ArtifactDock } from "../artifacts/ArtifactDock";
import { useArtifactPanel } from "../artifacts/ArtifactPanelContext";
import { ChatColumn } from "./ChatColumn";
import type { ChatProps } from "./ChatScreen";
import { NowPanel } from "./NowPanel";

export function ChatWithPanel({ conversationId, screen }: ChatProps) {
  const panel = useArtifactPanel();
  // in the Mini App the native back button closes the artifact panel
  useBackButton(panel?.openId ? panel.close : null);
  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1">
        <ChatColumn conversationId={conversationId} screen={screen} />
      </div>
      {panel?.openId ? (
        <ArtifactDock id={panel.openId} onClose={panel.close} />
      ) : (
        // skipped in the narrow side panel, which passes a screen context
        screen === undefined && <NowPanel />
      )}
    </div>
  );
}
