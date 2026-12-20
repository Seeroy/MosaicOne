import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import { leaseTestStack, type TestStack } from "@mosaic/sdk/testing";
import { Redis } from "ioredis";
import { createRedisReservations } from "./reservations.ts";

let stack: TestStack;
let redis: Redis;

beforeAll(async () => {
  stack = await leaseTestStack();
  redis = new Redis(stack.redisUrl);
}, 180_000);

afterAll(async () => {
  await redis?.quit();
  await stack?.release();
}, 60_000);

// a second process of the hub: it holds an amount, says what it sees held and lives until it is killed
const OTHER_PROCESS = `
import { Redis } from "ioredis";
import { createRedisReservations } from ${JSON.stringify(fileURLToPath(new URL("./reservations.ts", import.meta.url)))};
const [url, key, amount] = process.argv.slice(1);
const hold = await createRedisReservations(new Redis(url)).hold(key, Number(amount));
console.log(hold.held);
`;

async function holdElsewhere(key: string, amount: number) {
  const child = Bun.spawn(
    [process.execPath, "-e", OTHER_PROCESS, stack.redisUrl, key, String(amount)],
    { cwd: fileURLToPath(new URL("../..", import.meta.url)), stdout: "pipe", stderr: "inherit" },
  );
  const { value } = await child.stdout.getReader().read();
  return { child, saw: Number(new TextDecoder().decode(value).trim()) };
}

describe("reservations of two processes", () => {
  test("each counts what the other holds, and a killed one holds only until its lease ends", async () => {
    const reservations = createRedisReservations(redis);
    const own = await reservations.hold("images:owner", 1);
    const other = await holdElsewhere("images:owner", 2);
    expect(other.saw).toBe(3);
    await own.release();

    other.child.kill("SIGKILL");
    await other.child.exited;
    const after = await reservations.hold("images:owner", 1);
    expect(after.held).toBe(3);
    await after.release();

    const later = createRedisReservations(redis, () => Date.now() + 31 * 60_000);
    expect((await later.hold("images:owner", 1)).held).toBe(1);
  }, 60_000);
});
