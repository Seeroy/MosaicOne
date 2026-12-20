import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ARTIFACT_STORAGE, type ArtifactStorage } from "@mosaic/artifacts";
import { type Database, PRISMA } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { ProfileService } from "../src/accounts/profile.service.ts";
import { type ApiHarness, apiCall, startApi } from "./harness.ts";
import { addUser, EVERYTHING } from "./isolation/seed.ts";

let api: ApiHarness;
let prisma: Database;
let owner: { userId: string; cookie: string };
let reader: { userId: string; cookie: string };
let listId = "";

const call = (who: { cookie: string }, method: string, path: string, body?: unknown) =>
  apiCall(
    () => api.base,
    () => who.cookie,
  )(method, `/api${path}`, body);
const Items = z.object({
  items: z.array(
    z.object({ id: z.string(), name: z.string(), title: z.string().nullable().optional() }),
  ),
});
const Received = z.object({
  items: z.array(
    z.object({
      title: z.string().nullable(),
      owner: z.object({ id: z.string(), name: z.string() }),
    }),
  ),
});
const offer = (): Promise<Response> =>
  call(owner, "POST", "/sharing/offers", {
    recipientId: reader.userId,
    space: "tasks",
    kind: "list",
    resourceId: listId,
  });
const rows = async (query: string, values: unknown[] = []): Promise<Record<string, unknown>[]> =>
  (await api.admin.query(query, values)).rows;

beforeAll(async () => {
  api = await startApi();
  expect(
    await api.installModule(
      new URL("../../../modules/tasks/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  prisma = api.app.get<Database>(PRISMA);
  owner = await addUser(prisma, 730001n, EVERYTHING);
  reader = await addUser(prisma, 730002n, EVERYTHING);
  const manager = api.app.get(ModuleManager, { strict: false });
  const context = { userId: owner.userId, locale: "en", timeZone: "UTC" };
  await manager.callTool("tasks.create", { title: "milk", list: "Hostile list title" }, context);
  const lists = z
    .object({ lists: z.array(z.object({ id: z.string(), name: z.string() })) })
    .parse(await manager.callTool("tasks.lists", {}, context)).lists;
  listId = lists.find((list) => list.name === "Hostile list title")?.id ?? "";
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("names of people", () => {
  test("lose direction marks, invisible characters and doubled spaces when saved", async () => {
    const saved = await call(owner, "PUT", "/account/profile", {
      fromTelegram: false,
      name: "‮Al​ex \t\n  Owner⁦",
    });
    expect(saved.status).toBe(200);
    expect(
      (await rows(`SELECT display_name FROM "user" WHERE id = $1`, [owner.userId]))[0],
    ).toEqual({ display_name: "Alex Owner" });
  });

  test("two people of one name are told apart in the lists", async () => {
    await call(reader, "PUT", "/account/profile", { fromTelegram: false, name: "Alex Owner" });
    await api.admin.query(`UPDATE "user" SET username = 'alex_real' WHERE id = $1`, [owner.userId]);
    const third = await addUser(prisma, 730003n, EVERYTHING);
    await call(third, "PUT", "/account/profile", { fromTelegram: false, name: "Alex Owner" });
    const people = Items.parse(await (await call(reader, "GET", "/sharing/people")).json());
    const names = people.items.map((item) => item.name).toSorted();
    expect(names).toContain("Alex Owner (@alex_real)");
    expect(names).toContain(`Alex Owner (#${third.userId.slice(-4)})`);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("an offer that was not accepted", () => {
  test("shows the recipient the sender and the kind, never the title the sender chose", async () => {
    expect((await offer()).status).toBe(201);
    const received = Received.parse(await (await call(reader, "GET", "/sharing/received")).json());
    expect(received.items[0]?.title).toBeNull();
    expect(received.items[0]?.owner.name).toContain("Alex Owner (@alex_real)");
    const notice = await rows(
      `SELECT title, body FROM notification WHERE user_id = $1 AND source = 'core'`,
      [reader.userId],
    );
    expect(JSON.stringify(notice)).not.toContain("Hostile");
    expect(JSON.stringify(notice)).toContain("Alex Owner (@alex_real)");
    const trail = await rows(
      `SELECT resource_name FROM audit_log WHERE user_id = $1 AND action = 'share.offer'`,
      [reader.userId],
    );
    expect(JSON.stringify(trail)).not.toContain("Hostile");
  });

  test("gives no avatar of the sender, until it is accepted", async () => {
    const storage = api.app.get<ArtifactStorage>(ARTIFACT_STORAGE, { strict: false });
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    await storage.put(`avatars/${owner.userId}/abc`, png, "image/png");
    await api.admin.query(
      `UPDATE "user" SET avatar_hash = 'abc', avatar_mime = 'image/png' WHERE id = $1`,
      [owner.userId],
    );
    const profiles = api.app.get(ProfileService);
    expect(await profiles.avatarFor(reader.userId, owner.userId)).toBeNull();
    const grant = (
      await rows(`SELECT id FROM share_grant WHERE recipient_id = $1`, [reader.userId])
    )[0];
    expect((await call(reader, "POST", `/sharing/${grant?.["id"]}/accept`)).status).toBe(204);
    expect((await profiles.avatarFor(reader.userId, owner.userId))?.hash).toBe("abc");
    const received = Received.parse(await (await call(reader, "GET", "/sharing/received")).json());
    expect(received.items[0]?.title).toBe("Hostile list title");
  });
});

describe("muting a sender", () => {
  test("refuses their offers as if nobody were there, takes the waiting ones away and can be undone", async () => {
    const grant = (
      await rows(`SELECT id FROM share_grant WHERE recipient_id = $1`, [reader.userId])
    )[0];
    await call(owner, "DELETE", `/sharing/${grant?.["id"]}`);
    expect((await offer()).status).toBe(201);
    const waiting = async (): Promise<number> =>
      (
        await rows(`SELECT id FROM share_grant WHERE recipient_id = $1 AND state = 'offered'`, [
          reader.userId,
        ])
      ).length;
    expect(await waiting()).toBe(1);

    expect((await call(reader, "PUT", `/sharing/muted/${owner.userId}`)).status).toBe(204);
    expect(await waiting()).toBe(0);
    const settled = await rows(
      `SELECT actions FROM notification WHERE user_id = $1 AND source = 'core' AND dedupe_key LIKE 'share-offer:%'`,
      [reader.userId],
    );
    expect(settled.every((row) => row["actions"] === null)).toBe(true);
    const refused = await offer();
    expect(refused.status).toBe(404);
    const list = Items.parse(await (await call(reader, "GET", "/sharing/muted")).json());
    expect(list.items.map((item) => item.id)).toEqual([owner.userId]);
    expect(
      (
        await rows(`SELECT action FROM audit_log WHERE user_id = $1 AND action LIKE 'share.mute'`, [
          reader.userId,
        ])
      ).length,
    ).toBe(1);

    expect((await call(reader, "DELETE", `/sharing/muted/${owner.userId}`)).status).toBe(204);
    expect((await call(reader, "DELETE", `/sharing/muted/${owner.userId}`)).status).toBe(404);
    expect((await offer()).status).toBe(201);
  });

  test("a stranger id or the account itself cannot be muted", async () => {
    expect((await call(reader, "PUT", `/sharing/muted/${reader.userId}`)).status).toBe(404);
    expect(
      (await call(reader, "PUT", `/sharing/muted/018f0000-0000-7000-8000-0000000000aa`)).status,
    ).toBe(404);
  });
});
