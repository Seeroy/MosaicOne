import type { AccountRights } from "@mosaic/api-client";
import {
  Broadcast,
  FileHtml,
  GlobeHemisphereWest,
  ImageSquare,
  Key,
  PlugsConnected,
  ShareNetwork,
  type Icon,
} from "@phosphor-icons/react";

export type RightSwitch = {
  [Key in keyof AccountRights]: AccountRights[Key] extends boolean ? Key : never;
}[keyof AccountRights];

/** in the order every list of rights shows them */
export const RIGHT_SWITCHES: ReadonlyArray<{ key: RightSwitch; icon: Icon }> = [
  { key: "ownAiKeys", icon: Key },
  { key: "webSearch", icon: GlobeHemisphereWest },
  { key: "imageGeneration", icon: ImageSquare },
  { key: "sharing", icon: ShareNetwork },
  { key: "htmlWidgets", icon: FileHtml },
  { key: "apiTokens", icon: Broadcast },
  { key: "remoteMcp", icon: PlugsConnected },
];
