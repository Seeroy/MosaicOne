"use client";

import { LinkedArtifactPanelProvider } from "./LinkedArtifactPanelProvider.tsx";
import { ArtifactLibrary } from "./ArtifactLibrary";

export function ArtifactsScreen() {
  return (
    <LinkedArtifactPanelProvider>
      <ArtifactLibrary />
    </LinkedArtifactPanelProvider>
  );
}
