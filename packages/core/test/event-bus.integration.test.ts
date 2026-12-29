import "reflect-metadata";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type HubStack, startHubStack } from "@mosaic/db/testing";
import { type DomainEvent, defineEvent } from "@mosaic/events";
import { type INestApplicationContext, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { z } from "zod";
import { runAsSystem, runAsUser } from "../src/context/request-context.ts";
import { DbModule, PRISMA } from "../src/db/db.module.ts";
import type { Database } from "../src/db/user-scope.ts";
import { EventBusModule } from "../src/events/event-bus.module.ts";
import { OutboxRelay } from "../src/events/outbox-relay.ts";
import { EventSubscriber, type HandlesEvents } from "../src/events/event-subscriber.decorator.ts";
import { recordEvent } from "../src/events/record-event.ts";

const ProbeHappened = defineEvent("probe.happened", 1, z.object({ n: z.number().int() }));
const ProbeIgnored = defineEvent("probe.ignored", 1, z.object({}));

let ownerId = "";
let otherId = "";

@EventSubscriber({ name: "probe", events: [ProbeHappened] })
class ProbeSubscriber implements HandlesEvents {
  readonly received: DomainEvent[] = [];
  async handle(event: DomainEvent): Promise<void> {
    this.received.push(event);
  }
}

const waitFor = async (check: () => boolean, timeoutMs: number): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) return true;
    await Bun.sleep(25);
  }
  return check();
};

let stack: HubStack;
let app: INestApplicationContext;
let prisma: Database;
let probe: ProbeSubscriber;

// the scoped client demands a user context, like every request and job does
const emit = <T extends { type: string; version: number; payload: z.ZodType }>(
  definition: T,
  payload: z.input<T["payload"]>,
  userId = ownerId,
): Promise<string> =>
  runAsUser(userId, { type: "system" }, () =>
    prisma.$transaction((tx) =>
      recordEvent(tx, definition, payload, { userId, actor: { type: "system" }, source: "core" }),
    ),
  );

// Prisma queries are lazy: awaiting inside an async function is what runs them
const listOutbox = async () => await prisma.outboxEvent.findMany();

beforeAll(async () => {
  stack = await startHubStack();
  const { databaseUrl, redisUrl } = stack;

  @Module({
    imports: [
      DbModule.forRoot(databaseUrl),
      // a long poll proves delivery comes from NOTIFY, not from polling
      EventBusModule.forRoot({
        databaseUrl,
        redisUrl,
        pollIntervalMs: 60_000,
      }),
    ],
    providers: [ProbeSubscriber],
  })
  class TestModule {}

  app = await NestFactory.createApplicationContext(TestModule, { logger: ["error", "warn"] });
  await app.init();
  prisma = app.get(PRISMA);
  probe = app.get(ProbeSubscriber);
  const [owner, other] = await runAsSystem(() =>
    Promise.all([
      prisma.user.create({ data: { telegramId: 1n } }),
      prisma.user.create({ data: { telegramId: 2n } }),
    ]),
  );
  ownerId = owner.id;
  otherId = other.id;
}, 120_000);

afterAll(async () => {
  await app?.close();
  await stack?.release();
}, 60_000);

describe("event bus", () => {
  test("a committed event reaches its subscriber through NOTIFY", async () => {
    const started = Date.now();
    const id = await emit(ProbeHappened, { n: 1 });
    expect(await waitFor(() => probe.received.some((event) => event.id === id), 3_000)).toBe(true);
    expect(Date.now() - started).toBeLessThan(3_000);

    const delivered = probe.received.find((event) => event.id === id);
    expect(delivered?.payload).toEqual({ n: 1 });
    expect(delivered?.userId).toBe(ownerId);
    expect(delivered?.source).toBe("core");
    expect(delivered?.occurredAt).toBeInstanceOf(Date);
    const row = await runAsSystem(() => prisma.outboxEvent.findUniqueOrThrow({ where: { id } }));
    expect(row.publishedAt).not.toBeNull();
  });

  test("an event committed while a batch is running does not wait for the next poll", async () => {
    const relay = app.get(OutboxRelay);
    const original = relay.relayBatch.bind(relay);
    let late = "";
    Object.assign(relay, {
      relayBatch: async () => {
        const moved = await original();
        if (late === "") {
          late = await emit(ProbeHappened, { n: 3 });
          // the notification arrives while the relay is still busy
          await Bun.sleep(200);
        }
        return moved;
      },
    });
    await emit(ProbeHappened, { n: 2 });
    expect(await waitFor(() => probe.received.some((event) => event.id === late), 3_000)).toBe(
      true,
    );
    Object.assign(relay, { relayBatch: original });
  });

  test("an event from a rolled back transaction is never delivered", async () => {
    let recorded = "";
    const rollback = runAsUser(ownerId, { type: "system" }, () =>
      prisma.$transaction(async (tx) => {
        recorded = await recordEvent(
          tx,
          ProbeHappened,
          { n: 2 },
          { userId: ownerId, actor: { type: "system" }, source: "core" },
        );
        throw new Error("rollback");
      }),
    );
    await expect(rollback).rejects.toThrow("rollback");

    const marker = await emit(ProbeHappened, { n: 3 });
    await waitFor(() => probe.received.some((event) => event.id === marker), 3_000);
    expect(probe.received.some((event) => event.id === recorded)).toBe(false);
  });

  test("an event published twice runs the handler once", async () => {
    const id = await emit(ProbeHappened, { n: 4 });
    await waitFor(() => probe.received.some((event) => event.id === id), 3_000);

    // a relay that crashed after enqueueing but before marking the row
    await runAsSystem(() =>
      prisma.outboxEvent.update({ where: { id }, data: { publishedAt: null } }),
    );
    const marker = await emit(ProbeHappened, { n: 5 });
    await waitFor(() => probe.received.some((event) => event.id === marker), 3_000);
    await Bun.sleep(200);

    expect(probe.received.filter((event) => event.id === id)).toHaveLength(1);
  });

  test("subscribers only get the event types they declared", async () => {
    const ignored = await emit(ProbeIgnored, {});
    const marker = await emit(ProbeHappened, { n: 6 });
    await waitFor(() => probe.received.some((event) => event.id === marker), 3_000);
    expect(probe.received.some((event) => event.id === ignored)).toBe(false);
    const row = await runAsSystem(() =>
      prisma.outboxEvent.findUniqueOrThrow({ where: { id: ignored } }),
    );
    expect(row.publishedAt).not.toBeNull();
  });
});

describe("user scope", () => {
  test("a query without a user context is refused", async () => {
    await expect(listOutbox()).rejects.toThrow(/needs a user context/);
  });

  test("a user sees only their own rows", async () => {
    const mine = await emit(ProbeIgnored, {});
    const theirs = await emit(ProbeIgnored, {}, otherId);
    const visible = await runAsUser(ownerId, { type: "system" }, () =>
      prisma.outboxEvent.findMany({ select: { id: true } }),
    );
    const ids = visible.map((row) => row.id);
    expect(ids).toContain(mine);
    expect(ids).not.toContain(theirs);
  });

  test("a write for another user is refused", async () => {
    const attempt = runAsUser(ownerId, { type: "system" }, () =>
      prisma.outboxEvent.create({
        data: {
          userId: otherId,
          type: "probe.ignored",
          version: 1,
          source: "core",
          actorType: "system",
          payload: {},
        },
      }),
    );
    await expect(attempt).rejects.toThrow(/differs from the request user/);
  });
});
