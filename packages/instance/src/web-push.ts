import { createHash } from "node:crypto";
import { type Database, runAsSystem, type SecretBox, isUniqueViolation } from "@mosaic/core";
import { generateRequestDetails, generateVAPIDKeys } from "web-push";
import { z } from "zod";
import { readSetting } from "./settings.ts";

// Web Push, the fallback channel of critical notifications (spec 9.4): the keys of the hub and the browsers that asked

const VAPID_KEY = "web_push.vapid";
/** a push service keeps a message this long for a device that is off */
const TTL_SECONDS = 24 * 60 * 60;
/** a push payload is limited to about 4 KB after encryption */
const BODY_CHARS = 600;

const VapidSchema = z.object({
  publicKey: z.string(),
  /** sealed with the instance key */
  privateKey: z.string(),
});

const KeysSchema = z.object({ p256dh: z.string(), auth: z.string() });
export type PushKeys = z.output<typeof KeysSchema>;

interface Vapid {
  publicKey: string;
  privateKey: string;
}

/** The key pair of the hub, made on first use; a pair the instance key cannot open is replaced */
async function vapidOf(prisma: Database, box: SecretBox): Promise<Vapid> {
  const read = async (): Promise<Vapid | null> => {
    const stored = await readSetting(prisma, VAPID_KEY, VapidSchema.nullable(), null);
    if (!stored) return null;
    try {
      return { publicKey: stored.publicKey, privateKey: box.open(stored.privateKey).plain };
    } catch {
      return null;
    }
  };
  const known = await read();
  if (known) return known;
  const made = generateVAPIDKeys();
  const value = { publicKey: made.publicKey, privateKey: box.seal(made.privateKey) };
  try {
    await prisma.appSetting.create({ data: { key: VAPID_KEY, value } });
    return made;
  } catch (error: unknown) {
    if (!isUniqueViolation(error)) throw error;
    // the api and the worker may both be first; the pair that was stored wins
    const winner = await read();
    if (winner) return winner;
    await prisma.appSetting.update({ where: { key: VAPID_KEY }, data: { value } });
    await runAsSystem(() => prisma.pushSubscription.deleteMany({}));
    return made;
  }
}

export const pushPublicKey = async (prisma: Database, box: SecretBox): Promise<string> =>
  (await vapidOf(prisma, box)).publicKey;

const hashOf = (endpoint: string): string => createHash("sha256").update(endpoint).digest("hex");

/** Keeps a browser's subscription for the owner of the current context; the same address replaces itself */
export async function savePushSubscription(
  prisma: Database,
  box: SecretBox,
  subscription: { userId: string; sessionId: string; endpoint: string; keys: PushKeys },
): Promise<string> {
  const endpointHash = hashOf(subscription.endpoint);
  const data = {
    sessionId: subscription.sessionId,
    endpoint: box.seal(subscription.endpoint),
    keys: box.seal(JSON.stringify(subscription.keys)),
  };
  // one browser shows one account: whoever subscribes it takes it from the one before
  await runAsSystem(() =>
    prisma.pushSubscription.deleteMany({
      where: { endpointHash, userId: { not: subscription.userId } },
    }),
  );
  const row = await prisma.pushSubscription.upsert({
    where: { endpointHash, userId: subscription.userId },
    create: { ...data, userId: subscription.userId, endpointHash },
    update: data,
  });
  return row.id;
}

/** A browser that can be written to: its session is still signed in */
const reachable = (userId: string, now: Date) => ({
  userId,
  session: { revokedAt: null, expiresAt: { gt: now } },
});

/** the users a push can reach: nothing of anybody else is claimed for this channel */
export async function pushReachableUsers(
  prisma: Database,
  now: Date = new Date(),
): Promise<string[]> {
  const found = await runAsSystem(() =>
    prisma.pushSubscription.findMany({
      where: { session: { revokedAt: null, expiresAt: { gt: now } } },
      select: { userId: true },
      distinct: ["userId"],
    }),
  );
  return found.map((row) => row.userId);
}

export interface PushMessage {
  id: string;
  title: string;
  body: string;
}

export interface PushTransport {
  /** guarded: the address of a push service comes from a browser */
  fetch(input: string, init: RequestInit): Promise<Response>;
  /** who the push service may contact about this sender: an https address or a mailto */
  subject: string;
  log?: ((message: string) => void) | undefined;
}

/** Sends a message to every signed in browser of the owner and returns how many push services accepted it */
export async function sendPush(
  prisma: Database,
  box: SecretBox,
  userId: string,
  message: PushMessage,
  transport: PushTransport,
  now: Date = new Date(),
): Promise<number> {
  const rows = await runAsSystem(() =>
    prisma.pushSubscription.findMany({ where: reachable(userId, now) }),
  );
  if (rows.length === 0) return 0;
  const vapid = await vapidOf(prisma, box);
  const payload = JSON.stringify({
    id: message.id,
    title: message.title,
    body: message.body.slice(0, BODY_CHARS),
    url: "/notifications",
  });
  let accepted = 0;
  for (const row of rows) {
    try {
      const keys = KeysSchema.parse(JSON.parse(box.open(row.keys).plain));
      const request = generateRequestDetails(
        { endpoint: box.open(row.endpoint).plain, keys },
        payload,
        {
          vapidDetails: { subject: transport.subject, ...vapid },
          TTL: TTL_SECONDS,
          urgency: "high",
          contentEncoding: "aes128gcm",
        },
      );
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers))
        if (name.toLowerCase() !== "content-length") headers.set(name, String(value));
      const response = await transport.fetch(request.endpoint, {
        method: request.method,
        headers,
        ...(request.body && { body: new Uint8Array(request.body) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        accepted += 1;
        await runAsSystem(() =>
          prisma.pushSubscription.update({ where: { id: row.id }, data: { lastSentAt: now } }),
        );
      } else if (response.status === 404 || response.status === 410) {
        // the browser dropped the subscription
        await runAsSystem(() => prisma.pushSubscription.deleteMany({ where: { id: row.id } }));
      } else transport.log?.(`push refused by the service: ${response.status}`);
    } catch (error: unknown) {
      // the address is a secret of the device, so only the kind of the failure is logged
      transport.log?.(`push not sent: ${error instanceof Error ? error.name : "unknown error"}`);
    }
  }
  return accepted;
}
