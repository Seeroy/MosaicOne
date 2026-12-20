import { afterAll, beforeAll, describe, expect, setDefaultTimeout, spyOn, test } from "bun:test";
import { type Database, PRISMA, runAsSystem } from "@mosaic/core";
import { signInitData } from "@mosaic/telegram";
import { z } from "zod";
import { ProfileService } from "../src/accounts/profile.service.ts";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { type ApiHarness, BOT_TOKEN, postUpdate, signIn, startApi, wait } from "./harness.ts";
import { addUser, EVERYTHING } from "./isolation/seed.ts";

// the name, handle and picture come from Telegram once a day, and only the person's own choices outlast them

setDefaultTimeout(120_000);

const SAM = 7_001n;
const LEE = 7_002n;
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const DAY_MS = 24 * 60 * 60_000;

let api: ApiHarness;
let prisma: Database;
let admin = "";
let sam: { userId: string; cookie: string };
let lee: { userId: string; cookie: string };
let output = "";

const photo = (marker: number, size = 128): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(size).fill(marker);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return bytes;
};

const call = (cookie: string, method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const Profile = z.object({
  name: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  username: z.string().nullable(),
  nameEdited: z.boolean(),
  fromTelegram: z.boolean(),
  avatar: z.string().nullable(),
});
const profileOf = async (who: { cookie: string }): Promise<z.output<typeof Profile>> =>
  Profile.parse(await (await call(who.cookie, "GET", "/account/profile")).json());

let updateId = 0;
const speak = (id: bigint, from: Record<string, unknown>): Promise<Response> => {
  updateId += 1;
  return postUpdate(api, SECRET, {
    update_id: 90_000 + updateId,
    message: {
      message_id: updateId,
      date: Math.floor(Date.now() / 1000),
      chat: { id: Number(id), type: "private" },
      from: { id: Number(id), is_bot: false, ...from },
      text: "/help",
      entities: [{ type: "bot_command", offset: 0, length: 5 }],
    },
  });
};

/** the day passes for the account, so the next message asks Telegram again */
const nextDay = async (userId: string, telegramId: bigint): Promise<void> => {
  api.app.get(ProfileService).throttle.forget(telegramId.toString());
  await runAsSystem(() =>
    prisma.user.update({
      where: { id: userId },
      data: { profileSyncedAt: new Date(Date.now() - 2 * DAY_MS) },
    }),
  );
};

beforeAll(async () => {
  for (const stream of [process.stdout, process.stderr]) {
    spyOn(stream, "write").mockImplementation((chunk) => {
      output += String(chunk);
      return true;
    });
  }
  api = await startApi();
  prisma = api.app.get(PRISMA);
  admin = await signIn(api);
  sam = await addUser(prisma, SAM, EVERYTHING);
  lee = await addUser(prisma, LEE, EVERYTHING);
}, 120_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("from Telegram", () => {
  test("the first message fills the name, the handle and the picture", async () => {
    api.telegram.addFile("sam-1", photo(1));
    api.telegram.setProfilePhoto(Number(SAM), "sam-1");
    await speak(SAM, { first_name: "Sam", last_name: "Acme", username: "sam_acme" });
    const filled = await wait(async () => {
      const found = await profileOf(sam);
      return found.avatar === null ? undefined : found;
    }, "the profile of Sam");
    expect(filled).toMatchObject({
      name: "Sam Acme",
      firstName: "Sam",
      lastName: "Acme",
      username: "sam_acme",
      nameEdited: false,
      fromTelegram: true,
    });
    const picture = await call(sam.cookie, "GET", filled.avatar?.replace("/api", "") ?? "/");
    expect(picture.status).toBe(200);
    expect(picture.headers.get("content-type")).toBe("image/jpeg");
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(photo(1));
  });

  test("Telegram is asked once a day, however many messages come", async () => {
    const asked = api.telegram.of("getUserProfilePhotos").length;
    api.telegram.addFile("sam-2", photo(2));
    api.telegram.setProfilePhoto(Number(SAM), "sam-2");
    await speak(SAM, { first_name: "Samuel", username: "sam_acme" });
    await speak(SAM, { first_name: "Samuel", username: "sam_acme" });
    await Bun.sleep(600);
    expect(api.telegram.of("getUserProfilePhotos").length).toBe(asked);
    expect((await profileOf(sam)).firstName).toBe("Sam");
  });

  test("a new day takes a new picture and a missing last name or handle", async () => {
    await nextDay(sam.userId, SAM);
    await speak(SAM, { first_name: "Samuel" });
    const renewed = await wait(async () => {
      const found = await profileOf(sam);
      return found.firstName === "Samuel" ? found : undefined;
    }, "the new name of Sam");
    expect(renewed).toMatchObject({ name: "Samuel", lastName: null, username: null });
    const picture = await call(sam.cookie, "GET", renewed.avatar?.replace("/api", "") ?? "/");
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(photo(2));
  });

  test("a name the person typed is kept, the rest is refreshed", async () => {
    const saved = await call(sam.cookie, "PUT", "/account/profile", {
      fromTelegram: true,
      name: "Sammy",
    });
    expect(saved.status).toBe(200);
    expect(await profileOf(sam)).toMatchObject({ name: "Sammy", nameEdited: true });
    await nextDay(sam.userId, SAM);
    await speak(SAM, { first_name: "Sam", last_name: "Acme", username: "sam_acme" });
    const found = await wait(async () => {
      const current = await profileOf(sam);
      return current.username === "sam_acme" ? current : undefined;
    }, "the handle of Sam");
    expect(found).toMatchObject({ name: "Sammy", firstName: "Sam", nameEdited: true });
    const back = await call(sam.cookie, "PUT", "/account/profile", {
      fromTelegram: true,
      name: null,
    });
    expect(Profile.parse(await back.json())).toMatchObject({ name: "Sam Acme", nameEdited: false });
  });

  test("with the switch off nothing is updated and what is there stays", async () => {
    await call(sam.cookie, "PUT", "/account/profile", { fromTelegram: false, name: null });
    const asked = api.telegram.of("getUserProfilePhotos").length;
    await nextDay(sam.userId, SAM);
    api.telegram.addFile("sam-3", photo(3));
    api.telegram.setProfilePhoto(Number(SAM), "sam-3");
    await speak(SAM, { first_name: "Somebody", last_name: "Else", username: "other" });
    await Bun.sleep(800);
    expect(await profileOf(sam)).toMatchObject({
      name: "Sam Acme",
      username: "sam_acme",
      fromTelegram: false,
    });
    expect(api.telegram.of("getUserProfilePhotos").length).toBe(asked);
    expect((await profileOf(sam)).avatar).not.toBeNull();
  });

  test("the Mini App signs in with a signed name and fills the profile too", async () => {
    const user = { id: Number(LEE), first_name: "Lee", last_name: "Doe", username: "lee_doe" };
    const signed = await fetch(`${api.base}/api/auth/telegram-app`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        initData: signInitData(
          { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user) },
          BOT_TOKEN,
        ),
      }),
    });
    expect(signed.status).toBeLessThan(300);
    const found = await wait(async () => {
      const current = await profileOf(lee);
      return current.firstName === "Lee" ? current : undefined;
    }, "the profile of Lee");
    expect(found).toMatchObject({ name: "Lee Doe", username: "lee_doe", avatar: null });
  });
});

describe("what Telegram does not give", () => {
  test("a photo that is a drawing is refused, a person without one has initials", async () => {
    await nextDay(lee.userId, LEE);
    api.telegram.addFile(
      "lee-svg",
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'),
    );
    api.telegram.setProfilePhoto(Number(LEE), "lee-svg");
    await speak(LEE, { first_name: "Lee", last_name: "Doe", username: "lee_doe" });
    await Bun.sleep(800);
    expect((await profileOf(lee)).avatar).toBeNull();
  });

  test("a photo over the size limit is refused", async () => {
    await runAsSystem(() =>
      prisma.user.update({
        where: { id: lee.userId },
        data: { profileFromTelegram: false },
      }),
    );
    await call(lee.cookie, "PUT", "/account/profile", { fromTelegram: true, name: null });
    api.telegram.addFile("lee-big", photo(9, 400_000));
    api.telegram.setProfilePhoto(Number(LEE), "lee-big");
    await speak(LEE, { first_name: "Lee", last_name: "Doe", username: "lee_doe" });
    await Bun.sleep(800);
    expect((await profileOf(lee)).avatar).toBeNull();
  });

  test("a photo the privacy settings hide removes the one kept", async () => {
    await nextDay(lee.userId, LEE);
    api.telegram.addFile("lee-ok", photo(5));
    api.telegram.setProfilePhoto(Number(LEE), "lee-ok");
    await speak(LEE, { first_name: "Lee" });
    await wait(async () => ((await profileOf(lee)).avatar === null ? undefined : true), "a photo");
    await nextDay(lee.userId, LEE);
    api.telegram.setProfilePhoto(Number(LEE), null);
    await speak(LEE, { first_name: "Lee" });
    await wait(async () => ((await profileOf(lee)).avatar === null ? true : undefined), "no photo");
  });

  test("a failing Telegram leaves the picture as it was", async () => {
    await nextDay(lee.userId, LEE);
    api.telegram.addFile("lee-2", photo(6));
    api.telegram.setProfilePhoto(Number(LEE), "lee-2");
    await speak(LEE, { first_name: "Lee" });
    await wait(async () => ((await profileOf(lee)).avatar === null ? undefined : true), "a photo");
    await nextDay(lee.userId, LEE);
    api.telegram.refuse("getUserProfilePhotos", { error_code: 500, description: "Internal" });
    await speak(LEE, { first_name: "Lee" });
    await Bun.sleep(1_000);
    api.telegram.allow("getUserProfilePhotos");
    expect((await profileOf(lee)).avatar).not.toBeNull();
  });
});

const avatarPath = async (who: { cookie: string }, of: string): Promise<string> => {
  const found = await call(who.cookie, "GET", "/account/profile");
  expect(found.status).toBe(200);
  return `/avatars/${of}`;
};

describe("who sees the picture", () => {
  test("the owner and the administrator do, a stranger and a forged id do not", async () => {
    const path = await avatarPath(sam, sam.userId);
    expect((await call(sam.cookie, "GET", path)).status).toBe(200);
    expect((await call(admin, "GET", path)).status).toBe(200);
    expect((await call(lee.cookie, "GET", path)).status).toBe(404);
    expect((await call(lee.cookie, "GET", `/avatars/${crypto.randomUUID()}`)).status).toBe(404);
    expect((await call(lee.cookie, "GET", "/avatars/not-an-id")).status).toBeGreaterThanOrEqual(
      400,
    );
    expect((await call("", "GET", path)).status).toBe(401);
  });

  test("names in the lists of sharing carry the picture only where people share", async () => {
    const before = z
      .object({ items: z.array(z.object({ id: z.string(), avatar: z.string().nullable() })) })
      .parse(await (await call(lee.cookie, "GET", "/sharing/people")).json());
    expect(before.items.find((item) => item.id === sam.userId)?.avatar).toBeNull();
    const grant = await runAsSystem(() =>
      prisma.shareGrant.create({
        data: {
          ownerId: sam.userId,
          recipientId: lee.userId,
          space: "core",
          kind: "x",
          resourceId: "1",
        },
      }),
    );
    // an offer that waits shows nothing of the one who made it
    expect((await call(lee.cookie, "GET", `/avatars/${sam.userId}`)).status).toBe(404);
    expect((await call(sam.cookie, "GET", `/avatars/${lee.userId}`)).status).toBe(404);
    await runAsSystem(() =>
      prisma.shareGrant.update({ where: { id: grant.id }, data: { state: "active" } }),
    );
    expect((await call(lee.cookie, "GET", `/avatars/${sam.userId}`)).status).toBe(200);
    expect((await call(sam.cookie, "GET", `/avatars/${lee.userId}`)).status).toBe(200);
    const received = z
      .object({
        items: z.array(
          z.object({ owner: z.object({ id: z.string(), avatar: z.string().nullable() }) }),
        ),
      })
      .parse(await (await call(lee.cookie, "GET", "/sharing/received")).json());
    expect(received.items[0]?.owner.avatar).toContain(`/api/avatars/${sam.userId}?v=`);
  });

  test("the people of the administrator show their pictures", async () => {
    const accounts = z
      .object({
        items: z.array(
          z.object({ id: z.string(), name: z.string().nullable(), avatar: z.string().nullable() }),
        ),
      })
      .parse(await (await call(admin, "GET", "/accounts")).json());
    expect(accounts.items.find((item) => item.id === sam.userId)).toMatchObject({
      name: "Sam Acme",
    });
    expect(accounts.items.find((item) => item.id === sam.userId)?.avatar).not.toBeNull();
  });
});

describe("the bot token", () => {
  test("is in no answer about the profile and in no log line", async () => {
    for (const path of [
      "/account/profile",
      "/account",
      "/auth/account",
      "/sharing/people",
      "/accounts",
    ]) {
      const text = await (await call(admin, "GET", path)).text();
      expect(text).not.toContain(BOT_TOKEN);
      expect(text).not.toContain("file/bot");
    }
    expect(output).not.toContain(BOT_TOKEN);
  });

  test("the writes of the profile are in the journal", async () => {
    const journal = await (await call(sam.cookie, "GET", "/audit?limit=50")).text();
    expect(journal).toContain("account.profile");
  });
});
