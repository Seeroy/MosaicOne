import { idleSeconds, keepAlive, waitFor } from "./docker.ts";
import { CONTROL_PORT, redisService } from "./services.ts";

// the redis nobody tests against: it knows who is using the shared services right now
export const KEY_PREFIX = "mosaic-test:";
const LEASE_MS = 30_000;
const BEAT_MS = 5_000;
// well within the idle time, whatever it is set to
const touchEveryMs = (): number => Math.min(30_000, (idleSeconds() * 1000) / 3);

/** shared by the processes of one `bun run test`, so its cleanup can tell its own marks from others */
export const runId = (): string => process.env["MOSAIC_TEST_RUN"] ?? `solo-${process.pid}`;

const RENEW = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) end return 0`;
const DROP = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0`;

export interface Control {
  client: Bun.RedisClient;
  /** containers this hold keeps from expiring */
  uses(container: string): void;
  /** takes a key that is free, and renews it until the hold is released */
  claim(key: string): Promise<boolean>;
  release(): Promise<void>;
}

/** a client of a redis that answers; a port that is only forwarded accepts connections before that */
export async function redisClient(url: string): Promise<Bun.RedisClient> {
  let client: Bun.RedisClient | undefined;
  await waitFor(async () => {
    const attempt = new Bun.RedisClient(url, { autoReconnect: false });
    try {
      await attempt.connect();
      await attempt.send("PING", []);
      client = attempt;
      return true;
    } catch (error: unknown) {
      attempt.close();
      throw error;
    }
  }, "redis");
  if (!client) throw new Error("redis did not answer");
  return client;
}

/** A mark that this process uses the shared services, with whatever it claims on top */
export async function holdControl(): Promise<Control> {
  const service = await redisService();
  const client = await redisClient(`redis://127.0.0.1:${service.port(CONTROL_PORT)}`);
  const owner = `${runId()}:${crypto.randomUUID()}`;
  const keys: string[] = [];
  const containers = new Set([service.name]);
  const claim = async (key: string): Promise<boolean> => {
    const name = `${KEY_PREFIX}${key}`;
    const taken = await client.send("SET", [name, owner, "NX", "PX", `${LEASE_MS}`]);
    if (taken !== "OK") return false;
    keys.push(name);
    return true;
  };
  await claim(`user:${owner}`);
  let touched = Date.now();
  const beat = setInterval(() => {
    for (const key of keys)
      void client.send("EVAL", [RENEW, "1", key, owner, `${LEASE_MS}`]).catch(() => undefined);
    if (Date.now() - touched < touchEveryMs()) return;
    touched = Date.now();
    for (const container of containers) void keepAlive(container);
  }, BEAT_MS);
  beat.unref();
  return {
    client,
    uses: (container) => {
      containers.add(container);
    },
    claim,
    release: async () => {
      clearInterval(beat);
      for (const key of keys) await client.send("EVAL", [DROP, "1", key, owner]);
      for (const container of containers) await keepAlive(container);
      client.close();
    },
  };
}
