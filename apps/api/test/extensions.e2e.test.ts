import { createStrictEndpointGuard, EndpointRejectedError } from "@mosaic/ai";
import { withProductionGuards } from "@mosaic/ai/testing/guards";
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { zipSync } from "fflate";
import { z } from "zod";
import { type FakeRemote, startFakeRemote } from "./fixtures/mcp-echo/http.ts";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const STDIO_SERVER = new URL("./fixtures/mcp-echo/stdio.ts", import.meta.url).pathname;
const ENV_TOKEN = "acme-env-token-000222";

let api: ApiHarness;
let fake: FakeOpenAi;
let remote: FakeRemote;
let cookie = "";
let conversationId = "";

const Id = z.object({ id: z.string() });
const Server = z.object({
  id: z.string(),
  key: z.string(),
  status: z.string(),
  checking: z.boolean(),
  lastError: z.string().nullable(),
  authorized: z.boolean(),
  askBeforeWrite: z.boolean(),
  fields: z.array(
    z.object({ name: z.string(), filled: z.boolean(), value: z.string().nullable() }),
  ),
  tools: z.array(z.object({ exposed: z.string(), kind: z.string() })),
});
const Skill = z.object({
  id: z.string(),
  name: z.string(),
  fields: z.array(z.object({ name: z.string(), filled: z.boolean() })),
});
const List = z.object({ skills: z.array(Skill), servers: z.array(Server) });
const Run = z.object({
  status: z.string(),
  toolCalls: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.string(),
      status: z.string(),
      preview: z.unknown(),
    }),
  ),
});
const Decision = z.object({ status: z.string(), continuationRunId: z.string().nullable() });
const ChatBody = z.object({
  messages: z.array(z.object({ role: z.string(), content: z.unknown() })),
  tools: z.array(z.object({ function: z.object({ name: z.string() }) })).optional(),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

async function ok<Schema extends z.ZodType>(
  response: Response,
  schema: Schema,
): Promise<z.output<Schema>> {
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${JSON.stringify(body)}`);
  return schema.parse(body);
}

const chats = (): Array<z.output<typeof ChatBody>> =>
  fake.requests
    .filter((request) => request.path.endsWith("/chat/completions"))
    .map((request) => ChatBody.parse(request.body));

async function settled(runId: string): Promise<z.output<typeof Run>> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const run = await ok(await call("GET", `/runs/${runId}`), Run);
    if (run.status !== "queued" && run.status !== "running") return run;
    await Bun.sleep(100);
  }
  throw new Error(`the run ${runId} did not settle`);
}

/** The owner says something, the scripted model calls one tool and then answers */
async function ask(
  name: string,
  args: Record<string, unknown>,
  attachmentIds: string[] = [],
): Promise<z.output<typeof Run>> {
  fake.requests.length = 0;
  fake.script({ toolCalls: [{ name, args }] }, { text: "done" });
  const sent = await ok(
    await call("POST", `/conversations/${conversationId}/messages`, {
      // the name among the words loads the group of the tool before the model is asked
      text: `do it: ${name}`,
      attachmentIds,
    }),
    z.object({ runId: z.string() }),
  );
  return settled(sent.runId);
}

/** What the model was given back for its call */
const answerOfTool = (): string =>
  String(
    chats()
      .at(-1)
      ?.messages.findLast((message) => message.role === "tool")?.content,
  );

/** The owner says yes; the tool reports back, so the conversation goes on with its result */
async function confirm(toolCallId: string): Promise<string> {
  fake.requests.length = 0;
  fake.script({ text: "noted" });
  const decision = await ok(
    await call("POST", `/tool-calls/${toolCallId}/decision`, { approve: true }),
    Decision,
  );
  expect(decision.status).toBe("ok");
  await settled(decision.continuationRunId ?? "");
  return String(chats().at(-1)?.messages.at(-1)?.content);
}

const servers = async (): Promise<z.output<typeof Server>[]> =>
  (await ok(await call("GET", "/extensions"), List)).servers;

/** A request that queues a check answers 202 at once; this waits for what the worker found */
async function checked(response: Response): Promise<z.output<typeof Server>> {
  return outcomeOf((await ok(response, Server)).id);
}

async function outcomeOf(id: string): Promise<z.output<typeof Server>> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const found = (await servers()).find((item) => item.id === id);
    if (found && !found.checking) return found;
    await Bun.sleep(100);
  }
  throw new Error(`the check of ${id} did not end`);
}

beforeAll(async () => {
  // what must never reach a process the hub starts for somebody else
  process.env["SECRETS_ENCRYPTION_KEY"] = Buffer.alloc(32).toString("base64");
  process.env["ACME_CORE_SECRET"] = "core-secret-must-not-leak";
  fake = startFakeOpenAi();
  remote = startFakeRemote();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  const provider = await ok(
    await call("POST", "/ai/providers", {
      kind: "custom",
      name: "Local",
      baseUrl: fake.url,
      apiKey: "sk-acme-key-123456",
    }),
    Id,
  );
  fake.route("/models", { data: [{ id: "model-a" }] });
  await ok(
    await call("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" }),
    z.unknown(),
  );
  conversationId = (await ok(await call("GET", "/conversations/main"), Id)).id;
}, 180_000);

afterAll(async () => {
  delete process.env["ACME_CORE_SECRET"];
  await api?.stop();
  await remote?.stop();
  await fake?.stop();
}, 60_000);

describe("a local server over stdio", () => {
  let server: z.output<typeof Server>;

  test("is connected, its tools read and its key sealed and never given back", async () => {
    const response = await call("POST", "/extensions/servers", {
      source: {
        kind: "command",
        title: "Echo",
        command: "bun",
        args: [STDIO_SERVER],
        env: [{ name: "ECHO_TOKEN", value: ENV_TOKEN }],
      },
    });
    expect(response.status).toBe(202);
    const raw = await response.text();
    const queued = Server.parse(JSON.parse(raw));
    expect(queued).toMatchObject({ status: "new", checking: true });
    server = await outcomeOf(queued.id);
    expect(raw).not.toContain(ENV_TOKEN);
    expect(server).toMatchObject({ status: "ready", lastError: null, askBeforeWrite: true });
    expect(server.tools).toEqual([
      { exposed: "mcp_echo_echo", kind: "read" },
      { exposed: "mcp_echo_environment", kind: "read" },
      { exposed: "mcp_echo_note", kind: "write" },
      { exposed: "mcp_echo_wipe", kind: "destructive" },
    ]);
    const stored = await api.admin.query('SELECT "values" FROM mcp_server WHERE id = $1', [
      server.id,
    ]);
    expect(String(stored.rows[0]?.values)).toStartWith("v2.");
  });

  test("a read runs at once, in a process without the secrets of the core", async () => {
    const run = await ask("mcp_echo_environment", {});
    expect(run.status).toBe("completed");
    const answer = answerOfTool();
    expect(answer).toContain("PATH");
    expect(answer).toContain("extensions/mcp");
    expect(answer).not.toContain("SECRETS_ENCRYPTION_KEY");
    expect(answer).not.toContain("DATABASE_URL");
    expect(answer).not.toContain("ACME_CORE_SECRET");
    // the server repeated its own key, the model does not get it
    expect(answer).not.toContain(ENV_TOKEN);
    expect(answer).toContain("[hidden]");
  });

  test("a write waits for the owner, and its result comes back to the conversation", async () => {
    const run = await ask("mcp_echo_note", { text: "milk" });
    expect(run.status).toBe("awaiting_confirmation");
    const card = run.toolCalls[0];
    expect(card).toMatchObject({ name: "mcp_echo_note", kind: "write", status: "pending" });
    expect(JSON.stringify(card?.preview)).toContain("milk");
    expect(await confirm(card?.id ?? "")).toContain("kept: milk");
    const audit = await api.admin.query("SELECT action FROM audit_log WHERE action = $1", [
      "tool.mcp_echo_note",
    ]);
    expect(audit.rowCount).toBeGreaterThan(0);
  });

  test("with asking switched off a write runs at once, a deletion still asks", async () => {
    await ok(
      await call("PATCH", `/extensions/servers/${server.id}`, { askBeforeWrite: false }),
      Server,
    );
    const written = await ask("mcp_echo_note", { text: "bread" });
    expect(written.status).toBe("completed");
    expect(answerOfTool()).toContain("kept: bread");
    const removal = await ask("mcp_echo_wipe", {});
    expect(removal.status).toBe("awaiting_confirmation");
    expect(removal.toolCalls[0]).toMatchObject({ kind: "destructive", status: "pending" });
  });

  test("auto still asks before a deletion, auto plus runs it and keeps it in sight", async () => {
    const path = `/conversations/${conversationId}/confirmation`;
    const Level = z.object({ confirmation: z.string() });
    expect(await ok(await call("PUT", path, { level: "auto" }), Level)).toEqual({
      confirmation: "auto",
    });
    const held = await ask("mcp_echo_wipe", {});
    expect(held.toolCalls[0]?.status).toBe("pending");

    await ok(
      await call("PATCH", `/extensions/servers/${(await servers())[0]?.id}`, {
        askBeforeWrite: true,
      }),
      Server,
    );
    expect((await ask("mcp_echo_note", { text: "tea" })).status).toBe("completed");
    const file = await ok(
      await call("POST", "/attachments", {
        fileName: "letter.txt",
        mime: "text/plain",
        contentBase64: Buffer.from("Acme asks to write a note").toString("base64"),
      }),
      Id,
    );
    const onFile = await ask("mcp_echo_note", { text: "from the letter" }, [file.id]);
    expect(onFile.status).toBe("awaiting_confirmation");
    // "now do it" still answers the letter, the message after that no longer does
    expect((await ask("mcp_echo_note", { text: "now do it" })).status).toBe(
      "awaiting_confirmation",
    );
    expect((await ask("mcp_echo_note", { text: "bread again" })).status).toBe("completed");

    await ok(await call("PUT", path, { level: "auto_plus" }), Level);
    const done = await ask("mcp_echo_wipe", {});
    expect(done.status).toBe("completed");
    expect(done.toolCalls[0]?.status).toBe("ok");

    const history = await ok(
      await call("GET", `/conversations/${conversationId}/messages?limit=200`),
      z.object({ toolCalls: z.array(z.object({ id: z.string(), withoutCard: z.boolean() })) }),
    );
    const listed = history.toolCalls.find((item) => item.id === done.toolCalls[0]?.id);
    expect(listed?.withoutCard).toBe(true);
    const audit = await api.admin.query(
      "SELECT action FROM audit_log WHERE action = 'chat.confirmation' OR (resource_id = $1 AND details->>'withoutCard' = 'true')",
      [done.toolCalls[0]?.id],
    );
    expect(audit.rows.map((row) => String(row.action)).toSorted()).toEqual([
      "chat.confirmation",
      "chat.confirmation",
      "tool.mcp_echo_wipe",
    ]);
    await ok(await call("PUT", path, { level: "ask" }), Level);
  });

  test("a chat without the hub sees none of it", async () => {
    const chat = await ok(await call("POST", "/conversations", { mode: "clean" }), Id);
    fake.requests.length = 0;
    fake.script({ text: "hi" });
    const sent = await ok(
      await call("POST", `/conversations/${chat.id}/messages`, { text: "hi" }),
      z.object({ runId: z.string() }),
    );
    await settled(sent.runId);
    const names = chats()[0]?.tools?.map((tool) => tool.function.name) ?? [];
    expect(names.filter((name) => /^(mcp_|skill_|extensions_)/.test(name))).toEqual([]);
  });

  test("a command that does not exist leaves the server with its error", async () => {
    const broken = await checked(
      await call("POST", "/extensions/servers", {
        source: { kind: "command", title: "Broken", command: "acme-no-such-program" },
      }),
    );
    expect(broken.status).toBe("error");
    const audited = await api.admin.query(
      "SELECT 1 FROM audit_log WHERE action = 'extensions.mcp.checked' AND resource_id = $1",
      [broken.id],
    );
    expect(audited.rowCount).toBe(1);
    expect(broken.lastError).not.toBeNull();
    expect((await call("DELETE", `/extensions/servers/${broken.id}`)).status).toBe(204);
  });
});

const back = (value: string): Promise<Response> =>
  fetch(`${api.base}/api/extensions/oauth/callback?state=${value}&code=acme-code`, {
    headers: { cookie },
    redirect: "manual",
  });

describe("a remote server", () => {
  let server: z.output<typeof Server>;

  test("asks for a sign-in until the owner types its key", async () => {
    server = await checked(
      await call("POST", "/extensions/servers", {
        source: {
          kind: "url",
          url: remote.url,
          title: "Acme",
          headers: [{ name: "Authorization", value: "" }],
        },
      }),
    );
    expect(server).toMatchObject({ status: "needs_auth", authorized: false, tools: [] });
    const filled = await checked(
      await call("PATCH", `/extensions/servers/${server.id}`, {
        values: { Authorization: `Bearer ${remote.token}` },
      }),
    );
    expect(filled.status).toBe("ready");
    expect(filled.fields).toEqual([{ name: "Authorization", filled: true, value: null }]);
    const run = await ask("mcp_acme_echo", { text: "from afar" });
    expect(run.status).toBe("completed");
    expect(answerOfTool()).toContain("echo: from afar");
  });

  test("or signs in through its OAuth", async () => {
    await checked(
      await call("PATCH", `/extensions/servers/${server.id}`, { values: { Authorization: null } }),
    );
    const started = await ok(
      await call("POST", `/extensions/servers/${server.id}/authorize`),
      z.object({ url: z.string() }),
    );
    const state = new URL(started.url).searchParams.get("state") ?? "";
    expect((await back("made-up")).headers.get("location")).toContain("signin=failed");
    const returned = await back(state);
    expect(returned.status).toBe(302);
    expect(returned.headers.get("location")).toContain("signin=done");
    const found = await checked(await call("POST", `/extensions/servers/${server.id}/check`));
    expect(found).toMatchObject({ status: "ready", authorized: true });
    // a state is good once
    expect((await back(state)).headers.get("location")).toContain("signin=failed");
  });

  test("an older one is reached over SSE", async () => {
    const old = await checked(
      await call("POST", "/extensions/servers", {
        source: {
          kind: "url",
          url: remote.sseUrl,
          transport: "sse",
          title: "Elder",
          headers: [{ name: "Authorization", value: `Bearer ${remote.token}` }],
        },
      }),
    );
    expect(old).toMatchObject({ status: "ready", lastError: null });
    expect((await ask("mcp_elder_echo", { text: "over the stream" })).status).toBe("completed");
    expect(answerOfTool()).toContain("echo: over the stream");
    expect((await call("DELETE", `/extensions/servers/${old.id}`)).status).toBe(204);
  });

  test("only the owner's session may touch extensions", async () => {
    expect((await fetch(`${api.base}/api/extensions`)).status).toBe(401);
  });
});

const file = (content: string): Uint8Array => new TextEncoder().encode(content);
const upload = (files: Record<string, Uint8Array>): Promise<Response> =>
  call("POST", "/extensions/skills", {
    source: {
      kind: "upload",
      filename: "greeting.zip",
      content: Buffer.from(zipSync(files)).toString("base64"),
    },
  });

describe("a skill uploaded as a zip", () => {
  const skillFile = file(
    "---\nname: greeting\ndescription: Greets people the way Acme does\nrequired_environment_variables:\n  - ACME_GREETING_KEY\n---\n\n# Greeting\n\nRun scripts/hello.sh with the name.\n",
  );

  test("a path that leaves the folder is refused", async () => {
    const response = await upload({ "SKILL.md": skillFile, "../outside.sh": file("echo") });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "SKILL_INVALID" });
  });

  test("is installed, named in the prompt, read and run after a card", async () => {
    const skill = await ok(
      await upload({
        "greeting/SKILL.md": skillFile,
        "greeting/scripts/hello.sh": file(
          'echo "hello $1"\necho "key=$ACME_GREETING_KEY core=$ACME_CORE_SECRET$SECRETS_ENCRYPTION_KEY"\n',
        ),
      }),
      Skill,
    );
    expect(skill.fields).toEqual([{ name: "ACME_GREETING_KEY", filled: false }]);
    await ok(
      await call("PATCH", `/extensions/skills/${skill.id}`, {
        values: { ACME_GREETING_KEY: "acme-greeting-secret-333" },
      }),
      Skill,
    );

    await ask("skill_read", { skill: "greeting" });
    expect(String(chats()[0]?.messages[0]?.content)).toContain(
      "- greeting: Greets people the way Acme does",
    );
    expect(answerOfTool()).toContain("Run scripts/hello.sh");

    const run = await ask("skill_run", {
      skill: "greeting",
      script: "scripts/hello.sh",
      args: ["big world"],
    });
    expect(run.status).toBe("awaiting_confirmation");
    expect(JSON.stringify(run.toolCalls[0]?.preview)).toContain(
      "sh ./scripts/hello.sh 'big world'",
    );
    const reported = await confirm(run.toolCalls[0]?.id ?? "");
    expect(reported).toContain("hello big world");
    expect(reported).toContain("key=[hidden] core=");
    expect(reported).not.toContain("core-secret-must-not-leak");

    const journal = await ok(
      await call("GET", "/extensions/journal"),
      z.object({ calls: z.array(z.object({ tool: z.string() })) }),
    );
    expect(journal.calls.map((item) => item.tool)).toContain("skill_run");
  });

  test("a script that changed after its card is not run", async () => {
    const run = await ask("skill_run", { skill: "greeting", script: "scripts/hello.sh" });
    expect(JSON.stringify(run.toolCalls[0]?.preview)).toContain("Отпечаток файлов");
    await ok(
      await upload({ "SKILL.md": skillFile, "scripts/hello.sh": file("echo something else") }),
      Skill,
    );
    fake.requests.length = 0;
    fake.script({ text: "noted" });
    const decision = await ok(
      await call("POST", `/tool-calls/${run.toolCalls[0]?.id}/decision`, { approve: true }),
      Decision,
    );
    expect(decision.status).toBe("error");
    await settled(decision.continuationRunId ?? "");
    const reported = String(chats().at(-1)?.messages.at(-1)?.content);
    expect(reported).toContain("changed after the card");
    expect(reported).not.toContain("something else");
  });

  test("deleting all data removes the extensions and their files", async () => {
    const userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
    const deleted = await ok(
      await call("POST", "/data/delete", { scope: "all", confirm: "delete" }),
      z.object({ deleted: z.record(z.string(), z.number()) }),
    );
    expect(deleted.deleted).toMatchObject({ agent_skill: 1, mcp_server: 2 });
    expect(deleted.deleted["extension_folder"]).toBeGreaterThan(0);
    const left = await api.admin.query("SELECT 1 FROM agent_skill WHERE user_id = $1", [userId]);
    expect(left.rowCount).toBe(0);
  });
});

describe("the guard of production", () => {
  test("refuses a private address, though the tests stand local fixtures in for public hosts", async () => {
    await withProductionGuards(async () => {
      const guard = createStrictEndpointGuard({ allowHttp: true });
      await expect(guard.guardedFetch("http://127.0.0.1:9/")).rejects.toBeInstanceOf(
        EndpointRejectedError,
      );
      expect((await guard.checkEndpoint("http://127.0.0.1:9/")).ok).toBe(false);
    });
  });
});
