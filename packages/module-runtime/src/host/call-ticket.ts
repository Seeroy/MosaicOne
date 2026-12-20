import { createHmac, timingSafeEqual } from "node:crypto";
import type { ShareOpening } from "@mosaic/core";

// api and worker both call a host while only the worker answers it, so the proof is signed and not remembered

/** covers the longest call, an automation of ten minutes, with room for what it leaves running */
const TICKET_MS = 15 * 60_000;

/** how the right to open shared data is written into a ticket */
const MARKS = {
  r: { write: false, assistant: false },
  w: { write: true, assistant: false },
  ra: { write: false, assistant: true },
  wa: { write: true, assistant: true },
} as const satisfies Record<string, ShareOpening>;

type Mark = keyof typeof MARKS;

const isMark = (text: string): text is Mark => Object.hasOwn(MARKS, text);

const markOf = ({ write, assistant }: ShareOpening): Mark =>
  write ? (assistant ? "wa" : "w") : assistant ? "ra" : "r";

const signature = (
  secret: string,
  slug: string,
  userId: string,
  until: number,
  mark: string | undefined,
): string =>
  createHmac("sha256", secret)
    .update(`host-call:${slug}:${userId}:${until}${mark === undefined ? "" : `:${mark}`}`)
    .digest("base64url");

export function issueTicket(
  secret: string,
  slug: string,
  userId: string,
  now: number = Date.now(),
  share?: ShareOpening,
): string {
  const until = now + TICKET_MS;
  const mark = share && markOf(share);
  const proof = signature(secret, slug, userId, until, mark);
  return [userId, until, ...(mark === undefined ? [] : [mark]), proof].join(".");
}

export interface TicketedCall {
  userId: string;
  share?: ShareOpening | undefined;
}

/** whom and for what the ticket was issued, undefined for a forged, foreign or expired one */
export function readCallTicket(
  secret: string,
  slug: string,
  ticket: string,
  now: number = Date.now(),
): TicketedCall | undefined {
  const parts = ticket.split(".");
  if (parts.length !== 3 && parts.length !== 4) return;
  const [userId, until] = parts;
  const mark = parts.length === 4 ? parts[2] : undefined;
  const proof = parts.at(-1);
  if (userId === undefined || until === undefined || proof === undefined) return;
  if (mark !== undefined && !isMark(mark)) return;
  const expected = Buffer.from(signature(secret, slug, userId, Number(until), mark));
  const given = Buffer.from(proof);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return;
  if (!(Number(until) > now)) return;
  return { userId, ...(mark !== undefined && { share: MARKS[mark] }) };
}

/** the user alone, undefined as above */
export const readTicket = (
  secret: string,
  slug: string,
  ticket: string,
  now: number = Date.now(),
): string | undefined => readCallTicket(secret, slug, ticket, now)?.userId;
