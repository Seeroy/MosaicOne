import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { z } from "zod";
import { LOGIN_PAYLOAD } from "@mosaic/telegram";
import { SignInRequests } from "../src/auth/sign-in-requests.service.ts";
import {
  type ApiHarness,
  type AskedSignIn,
  askToSignIn,
  codeInLink,
  confirmInBot,
  cookieOf,
  OWNER_TELEGRAM_ID,
  pollSignIn,
  PUBLIC_URL,
  signIn as signInAs,
  startApi,
} from "./harness.ts";

let api: ApiHarness;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

beforeEach(async () => {
  await api.resetLimits();
});

afterAll(async () => {
  await api?.stop();
}, 60_000);

const createChallenge = (): Promise<AskedSignIn> => askToSignIn(api);

const poll = (challenge: AskedSignIn, secret = challenge.secret): Promise<Response> =>
  pollSignIn(api, { id: challenge.id, secret });

const requests = () => api.app.get(SignInRequests);
const linkOf = (challenge: AskedSignIn): string => codeInLink(challenge.link, LOGIN_PAYLOAD);

const wrongCode = (challenge: AskedSignIn): string =>
  challenge.code === "000000" ? "000001" : "000000";

/** an account beside the administrator, as an invitation would have made it */
const addAccount = async (telegramId: number): Promise<string> => {
  const made = await api.admin.query(
    'INSERT INTO "user" (id, telegram_id, updated_at) VALUES (gen_random_uuid(), $1, now()) RETURNING id, role',
    [telegramId],
  );
  expect(made.rows[0]?.role).toBe("user");
  return String(made.rows[0]?.id);
};

/** Runs the whole sign-in and returns the session cookie */
async function signIn(): Promise<string> {
  const cookie = await signInAs(api);
  expect(cookie).toStartWith("mosaic_session=");
  return cookie;
}

const get = (path: string, cookie?: string): Promise<Response> =>
  fetch(`${api.base}${path}`, { headers: cookie ? { cookie } : {} });

describe("signing in", () => {
  test("a protected route is closed without a session", async () => {
    const response = await get("/api/auth/session");
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "UNAUTHENTICATED" });
    expect((await get("/api/modules/registry")).status).toBe(401);
  });

  test("the request waits for whoever opens its link, and nobody is written to", async () => {
    api.telegram.clear();
    const challenge = await createChallenge();
    expect(challenge.link).toStartWith("https://t.me/mosaic_test_bot?start=login_");
    // the link opens the bot, it must not carry what confirms or what signs in
    expect(challenge.link).not.toContain(challenge.code);
    expect(challenge.link).not.toContain(challenge.secret);
    expect(api.telegram.messages()).toEqual([]);
    const stored = await api.admin.query("SELECT user_id FROM login_challenge WHERE id = $1", [
      challenge.id,
    ]);
    expect(stored.rows[0]?.user_id).toBeNull();
  });

  test("the owner opens the link, types the code and the browser gets a session", async () => {
    const challenge = await createChallenge();
    const pending = await poll(challenge);
    expect(await pending.json()).toEqual({ status: "pending" });
    expect(pending.headers.get("set-cookie")).toBeNull();

    // opening alone confirms nothing
    expect(await requests().open(OWNER_TELEGRAM_ID, linkOf(challenge))).toMatchObject({
      kind: "opened",
    });
    expect(await (await poll(challenge)).json()).toEqual({ status: "opened" });
    expect(await requests().answer(OWNER_TELEGRAM_ID, challenge.code)).toEqual({
      kind: "confirmed",
    });

    const confirmed = await poll(challenge);
    expect(await confirmed.json()).toEqual({ status: "confirmed" });
    const cookie = cookieOf(confirmed);
    expect(confirmed.headers.get("set-cookie")).toContain("HttpOnly");

    const session = await get("/api/auth/session", cookie);
    expect(session.status).toBe(200);
    expect(await session.json()).toMatchObject({
      userId: expect.any(String),
      sessionId: expect.any(String),
    });
  });

  test("a challenge turns into a session only once", async () => {
    const challenge = await createChallenge();
    await confirmInBot(api, challenge);
    expect((await poll(challenge)).status).toBe(200);
    const again = await poll(challenge);
    expect(again.status).toBe(410);
    expect(await again.json()).toMatchObject({ code: "LOGIN_CHALLENGE_EXPIRED" });
  });

  test("a wrong secret is a 404 and does not reveal the challenge", async () => {
    const challenge = await createChallenge();
    expect((await poll(challenge, "not-the-secret")).status).toBe(404);
  });

  test("declining ends the attempt", async () => {
    const challenge = await createChallenge();
    await requests().open(OWNER_TELEGRAM_ID, linkOf(challenge));
    expect(await requests().decline(OWNER_TELEGRAM_ID, challenge.id)).toBe("ok");
    const response = await poll(challenge);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "LOGIN_CHALLENGE_DENIED" });
    expect(await requests().answer(OWNER_TELEGRAM_ID, challenge.code)).toBeNull();
  });

  test("three wrong codes end the attempt, and the right one no longer helps", async () => {
    const challenge = await createChallenge();
    await requests().open(OWNER_TELEGRAM_ID, linkOf(challenge));
    const wrong = wrongCode(challenge);
    expect(await requests().answer(OWNER_TELEGRAM_ID, wrong)).toEqual({ kind: "wrong", left: 2 });
    expect(await requests().answer(OWNER_TELEGRAM_ID, wrong)).toEqual({ kind: "wrong", left: 1 });
    expect(await requests().answer(OWNER_TELEGRAM_ID, wrong)).toEqual({ kind: "denied" });
    expect(await requests().answer(OWNER_TELEGRAM_ID, challenge.code)).toBeNull();
    expect((await poll(challenge)).status).toBe(403);
  });

  test("a code typed without an opened link confirms nothing", async () => {
    const challenge = await createChallenge();
    expect(await requests().answer(OWNER_TELEGRAM_ID, challenge.code)).toBeNull();
    expect(await (await poll(challenge)).json()).toEqual({ status: "pending" });
  });

  test("somebody without an account can neither open nor confirm a request", async () => {
    const challenge = await createChallenge();
    expect(await requests().open(1n, linkOf(challenge))).toEqual({ kind: "expired" });
    expect(await requests().answer(1n, challenge.code)).toBeNull();
    expect(await requests().decline(1n, challenge.id)).toBe("expired");
    expect(await (await poll(challenge)).json()).toEqual({ status: "pending" });
  });

  test("an opened request belongs to who opened it first", async () => {
    await addAccount(555002);
    const challenge = await createChallenge();
    await requests().open(OWNER_TELEGRAM_ID, linkOf(challenge));
    expect(await requests().open(555002n, linkOf(challenge))).toEqual({ kind: "expired" });
    expect(await requests().answer(555002n, challenge.code)).toBeNull();
    expect(await requests().decline(555002n, challenge.id)).toBe("expired");
    expect(await requests().answer(OWNER_TELEGRAM_ID, challenge.code)).toEqual({
      kind: "confirmed",
    });
  });

  test("a second opened page takes the place of the first", async () => {
    const first = await createChallenge();
    const second = await createChallenge();
    await requests().open(OWNER_TELEGRAM_ID, linkOf(first));
    await requests().open(OWNER_TELEGRAM_ID, linkOf(second));
    expect((await poll(first)).status).toBe(403);
    expect(await requests().answer(OWNER_TELEGRAM_ID, second.code)).toEqual({ kind: "confirmed" });
  });

  test("a request that ran out of time cannot be confirmed", async () => {
    const challenge = await createChallenge();
    await requests().open(OWNER_TELEGRAM_ID, linkOf(challenge));
    await api.admin.query(
      "UPDATE login_challenge SET expires_at = now() - interval '1 second' WHERE id = $1",
      [challenge.id],
    );
    expect(await requests().answer(OWNER_TELEGRAM_ID, challenge.code)).toEqual({ kind: "expired" });
    expect((await poll(challenge)).status).not.toBe(200);
  });

  test("opening links is rate limited per Telegram account", async () => {
    const challenge = await createChallenge();
    const kinds: string[] = [];
    for (let i = 0; i < 12; i += 1)
      kinds.push((await requests().open(OWNER_TELEGRAM_ID, linkOf(challenge))).kind);
    expect(kinds).toContain("limited");
  });

  test("asking for challenges is rate limited per address", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      statuses.push((await fetch(`${api.base}/api/auth/challenges`, { method: "POST" })).status);
    }
    expect(statuses).toContain(429);
  });
});

describe("accounts beside the administrator", () => {
  test("a sign-in leaves them and their schedules alone, and each signs in as itself", async () => {
    const id = await addAccount(555001);
    await api.admin.query(
      `INSERT INTO scheduled_fire (user_id, source, key, fire_at, time_zone, title)
       VALUES ($1, 'core', 'other.job', now() + interval '1 day', 'UTC', 'job')`,
      [id],
    );
    const cookie = await signInAs(api, { telegramId: 555001n });
    expect(await (await get("/api/auth/session", cookie)).json()).toMatchObject({ userId: id });
    expect(await (await get("/api/auth/account", cookie)).json()).toMatchObject({ role: "user" });
    const user = await api.admin.query('SELECT blocked_at FROM "user" WHERE id = $1', [id]);
    expect(user.rows[0]?.blocked_at).toBeNull();
    const fires = await api.admin.query(
      "SELECT count(*)::int AS n FROM scheduled_fire WHERE user_id = $1",
      [id],
    );
    expect(fires.rows[0]?.n).toBe(1);
  });

  test("the administrator stays who it was, and nothing here makes an account", async () => {
    await createChallenge();
    const admins = await api.admin.query(
      `SELECT telegram_id FROM "user" WHERE role = 'administrator'`,
    );
    expect(admins.rows).toEqual([{ telegram_id: String(OWNER_TELEGRAM_ID) }]);
    const count = async () =>
      (await api.admin.query('SELECT count(*)::int AS n FROM "user"')).rows[0]?.n;
    const known = await count();
    expect(await api.auth.signInFromMiniApp(777002n, { ip: null, userAgent: null })).toBeNull();
    expect(await api.auth.isKnownUser(777002n)).toBe(false);
    expect(await count()).toBe(known);
  });
});

describe("sessions", () => {
  test("lists sessions, marks the current one and ends the others", async () => {
    const first = await signIn();
    const second = await signIn();
    const list = z.object({
      sessions: z.array(z.object({ id: z.string(), current: z.boolean() })),
    });
    const seen = list.parse(await (await get("/api/auth/sessions", second)).json());
    expect(seen.sessions.length).toBeGreaterThanOrEqual(2);
    expect(seen.sessions.filter((item) => item.current)).toHaveLength(1);

    const ended = await fetch(`${api.base}/api/auth/sessions/end-others`, {
      method: "POST",
      headers: { cookie: second },
    });
    expect(ended.status).toBe(200);
    expect((await get("/api/auth/session", first)).status).toBe(401);
    expect((await get("/api/auth/session", second)).status).toBe(200);
  });

  test("the account names the Telegram that signs in, and only a session may ask", async () => {
    const cookie = await signIn();
    const response = await get("/api/auth/account", cookie);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      telegramId: OWNER_TELEGRAM_ID.toString(),
      // the harness plugs a fake bot in
      bot: true,
    });
    expect((await get("/api/auth/account")).status).toBe(401);
  });

  test("logout ends the session and clears the cookie", async () => {
    const cookie = await signIn();
    const response = await fetch(`${api.base}/api/auth/logout`, {
      method: "POST",
      headers: { cookie },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await get("/api/auth/session", cookie)).status).toBe(401);
  });

  test("a write that carries a foreign origin is refused", async () => {
    const cookie = await signIn();
    const foreign = await fetch(`${api.base}/api/auth/sessions/end-others`, {
      method: "POST",
      headers: { cookie, origin: "https://evil.example" },
    });
    expect(foreign.status).toBe(403);
    expect(await foreign.json()).toMatchObject({
      code: "LOGIN_ORIGIN_REJECTED",
      params: { address: PUBLIC_URL },
    });
    const own = await fetch(`${api.base}/api/auth/sessions/end-others`, {
      method: "POST",
      headers: { cookie, origin: PUBLIC_URL },
    });
    expect(own.status).toBe(200);
  });

  test("ending a session that is not yours is a 404", async () => {
    const cookie = await signIn();
    const response = await fetch(
      `${api.base}/api/auth/sessions/01a227a9-c540-750d-9497-9565d6a3dca6`,
      {
        method: "DELETE",
        headers: { cookie },
      },
    );
    expect(response.status).toBe(404);
  });
});

describe("module routes sit behind the session", () => {
  test("the registry is empty for a signed-in owner and a ghost module is a 404", async () => {
    const cookie = await signIn();
    expect(await (await get("/api/modules/registry", cookie)).json()).toEqual({ modules: [] });
    expect((await get("/api/m/ghost/ping", cookie)).status).toBe(404);
    expect((await get("/api/m/ghost/ping")).status).toBe(401);
  });
});
