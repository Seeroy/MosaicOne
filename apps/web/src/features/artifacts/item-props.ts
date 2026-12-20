import type { Artifact } from "@mosaic/api-client";

export interface ItemProps {
  artifact: Artifact & { snippet: string | null };
  selected: boolean;
  active: boolean;
  onOpen: () => void;
  onSelect: (selected: boolean) => void;
}
