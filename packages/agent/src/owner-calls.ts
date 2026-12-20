import { randomUUID } from "node:crypto";

// marks writes made without a model, such as quick capture: `owner:<channel>:<random>`

export type OwnerChannel = "web" | "miniapp" | "telegram";

const OWNER_CALL = /^owner:(web|miniapp|telegram):/;

export const ownerCallId = (channel: OwnerChannel): string =>
  `owner:${channel}:${randomUUID().slice(0, 8)}`;

export function ownerChannelOf(callId: string): OwnerChannel | null {
  const channel = OWNER_CALL.exec(callId)?.[1];
  return channel === "web" || channel === "miniapp" || channel === "telegram" ? channel : null;
}
