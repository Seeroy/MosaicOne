import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, json, signIn } from "./harness.ts";

setDefaultTimeout(30_000);

const NOTES = new URL("../../../modules/notes/", import.meta.url).pathname;

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let providerId = "";

const Id = z.object({ id: z.string() });
const Sent = z.object({ runId: z.string() });
const Project = z.object({
  id: z.string(),
  title: z.string(),
  mode: z.string(),
  memoryPath: z.string(),
  chatCount: z.number(),
  fileCount: z.number(),
});
const Chat = z.object({
  id: z.string(),
  mode: z.string(),
  project: z.object({ id: z.string(), title: z.string() }).nullable(),
});
const Detail = z.object({
  project: Project,
  files: z.array(z.object({ id: z.string() })),
  chats: z.array(Chat),
  memory: z.string().nullable(),
});
const Chats = z.object({ conversations: z.array(Chat) });

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  fake.route("/models", { data: [{ id: "model-a" }, { id: "model-b" }] });
  providerId = Id.parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  ).id;
  expect((await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" })).status).toBe(
    200,
  );
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

const call = apiCall(
  () => api.base,
  () => cookie,
);

async function say(
  conversationId: string,
  text: string,
  attachmentIds: readonly string[] = [],
): Promise<void> {
  const response = await call("POST", `/api/conversations/${conversationId}/messages`, {
    text,
    ...(attachmentIds.length > 0 && { attachmentIds }),
  });
  expect(response.status).toBe(202);
  const { runId } = await json(response, Sent);
  const until = Date.now() + 20_000;
  for (;;) {
    const run = await json(
      await call("GET", `/api/runs/${runId}`),
      z.object({ status: z.string() }),
    );
    if (run.status !== "queued" && run.status !== "running") return;
    if (Date.now() > until) throw new Error("the run did not finish");
    await Bun.sleep(150);
  }
}

const sentWith = (text: string): string =>
  fake.requests
    .map((request) => JSON.stringify(request.body))
    .find((body) => body.includes(text)) ?? "";

const detail = async (id: string) => json(await call("GET", `/api/projects/${id}`), Detail);

describe("chat projects", () => {
  let projectId = "";
  let chatId = "";
  let fileId = "";

  test("a project is made with a memory path of its own", async () => {
    const response = await call("POST", "/api/projects", { title: "Ремонт Acme", mode: "memory" });
    expect(response.status).toBe(201);
    const project = await json(response, Project);
    projectId = project.id;
    expect(project.memoryPath).toBe("projects/remont-acme.md");
    const twin = await json(await call("POST", "/api/projects", { title: "Ремонт Acme" }), Project);
    expect(twin.memoryPath).toBe("projects/remont-acme-2.md");
  });

  test("a chat of a project takes its mode and cannot change it alone", async () => {
    const response = await call("POST", "/api/conversations", { projectId, mode: "clean" });
    expect(response.status).toBe(201);
    const chat = await json(response, Chat);
    chatId = chat.id;
    expect(chat).toMatchObject({ mode: "memory", project: { id: projectId } });
    expect((await call("PATCH", `/api/conversations/${chatId}`, { mode: "hub" })).status).toBe(400);
    expect((await call("PATCH", `/api/projects/${projectId}`, { mode: "hub" })).status).toBe(200);
    expect((await detail(projectId)).chats).toMatchObject([{ id: chatId, mode: "hub" }]);
  });

  test("files are attached from the library and what they say reaches the model", async () => {
    const created = await call("POST", "/api/artifacts", {
      title: "estimate.md",
      kind: "document",
      content: "Flooring of the office costs 42000.",
    });
    expect(created.status).toBe(201);
    fileId = (await json(created, Id)).id;
    const added = await call("POST", `/api/projects/${projectId}/files`, {
      artifactIds: [fileId, fileId],
    });
    expect(await json(added, Project)).toMatchObject({ fileCount: 1 });
    expect(
      (
        await call("PATCH", `/api/projects/${projectId}`, {
          instruction: "Answer for Alex",
          model: { providerId, model: "model-b" },
        })
      ).status,
    ).toBe(200);
    fake.requests.length = 0;
    await say(chatId, "How much is the flooring?");
    const body = sentWith("How much is the flooring?");
    expect(body).toContain('"model":"model-b"');
    expect(body).toContain("Answer for Alex");
    expect(body).toContain("costs 42000");
  });

  test("a chat outside the project gets nothing of it", async () => {
    const other = await json(await call("POST", "/api/conversations", {}), Chat);
    fake.requests.length = 0;
    await say(other.id, "And the flooring elsewhere?");
    const body = sentWith("And the flooring elsewhere?");
    expect(body).toContain('"model":"model-a"');
    expect(body).not.toContain("Answer for Alex");
    expect(body).not.toContain("costs 42000");
  });

  test("a chat moves into a project and out of it", async () => {
    const chat = await json(await call("POST", "/api/conversations", { mode: "hub" }), Chat);
    const moved = await json(
      await call("PATCH", `/api/conversations/${chat.id}`, { projectId }),
      Chat,
    );
    const target = (await detail(projectId)).project;
    expect(moved).toMatchObject({ mode: target.mode, project: { id: projectId } });
    expect((await detail(projectId)).chats.map((item) => item.id)).toContain(chat.id);

    const out = await json(
      await call("PATCH", `/api/conversations/${chat.id}`, { projectId: null }),
      Chat,
    );
    expect(out).toMatchObject({ mode: target.mode, project: null });
    expect((await detail(projectId)).chats.map((item) => item.id)).not.toContain(chat.id);

    const missing = "01900000-0000-7000-8000-000000000000";
    expect(
      (await call("PATCH", `/api/conversations/${chat.id}`, { projectId: missing })).status,
    ).toBe(404);
    const main = await json(await call("GET", "/api/conversations/main"), Id);
    expect((await call("PATCH", `/api/conversations/${main.id}`, { projectId })).status).toBe(400);
    const audit = await api.admin.query(
      "SELECT changes FROM audit_log WHERE resource_id = $1 AND changes::text LIKE '%project%'",
      [chat.id],
    );
    expect(audit.rowCount).toBe(2);
  });

  test("files sent or made in a chat of a project join its knowledge base", async () => {
    const own = await json(await call("POST", "/api/projects", { title: "Archive Acme" }), Project);
    const chat = await json(await call("POST", "/api/conversations", { projectId: own.id }), Chat);
    const upload = async (fileName: string) =>
      json(
        await call("POST", "/api/attachments", {
          fileName,
          mime: "text/plain",
          contentBase64: Buffer.from(`Notes of ${fileName}`).toString("base64"),
          conversationId: chat.id,
        }),
        Id,
      );
    const sent = await upload("sent.txt");
    await upload("never-sent.txt");
    fake.script(
      {
        toolCalls: [
          {
            name: "artifact_create",
            args: { kind: "document", title: "plan.md", content: "Plan" },
          },
        ],
      },
      { text: "Saved." },
    );
    await say(chat.id, "Make a plan from this file", [sent.id]);
    const files = await json(
      await call("GET", `/api/projects/${own.id}`),
      z.object({ files: z.array(z.object({ title: z.string() })) }),
    );
    expect(files.files.map((file) => file.title).toSorted()).toEqual(["plan.md", "sent.txt"]);
    expect((await call("DELETE", `/api/projects/${own.id}`)).status).toBe(204);
  });

  test("a project is found by the search", async () => {
    const found = await json(
      await call("GET", `/api/search?q=${encodeURIComponent("Ремонт")}`),
      z.object({
        groups: z.array(
          z.object({
            provider: z.string(),
            hits: z.array(z.object({ id: z.string(), path: z.string().optional() })),
          }),
        ),
      }),
    );
    const projects = found.groups.find((group) => group.provider === "core.projects");
    expect(projects?.hits).toContainEqual({ id: projectId, path: `/projects/${projectId}` });
  });

  test("notes with the tag of a project are part of its knowledge base", async () => {
    expect(await api.installModule(NOTES, "builtin")).toBe("active");
    const own = await json(await call("POST", "/api/projects", { title: "#Garden Acme" }), Project);
    expect(
      (
        await call("POST", "/api/m/notes/notes", {
          title: "Seeds",
          body: "The tulip bulbs are in the Acme shed",
          tags: ["garden acme"],
        })
      ).status,
    ).toBe(201);
    await call("POST", "/api/m/notes/notes", { title: "Other", body: "tulip", tags: ["else"] });
    const Records = z.object({
      project: z.object({ tag: z.string() }),
      records: z.array(z.object({ module: z.string(), title: z.string() })),
      recordCount: z.number(),
    });
    const shown = await json(await call("GET", `/api/projects/${own.id}`), Records);
    expect(shown).toEqual({
      project: { tag: "garden acme" },
      records: [{ module: "notes", title: "Seeds" }],
      recordCount: 1,
    });

    const chat = await json(await call("POST", "/api/conversations", { projectId: own.id }), Chat);
    fake.requests.length = 0;
    fake.script({ text: "In the shed." });
    await say(chat.id, "Where are the tulip bulbs?");
    const asked = JSON.stringify(fake.requests[0]?.body);
    expect(asked).toContain("tag of this project");
    expect(asked).toContain("notes record");
    expect(asked).toContain("Acme shed");

    // memory alone is no way to the data of modules
    await call("PATCH", `/api/projects/${own.id}`, { mode: "memory" });
    fake.requests.length = 0;
    fake.script({ text: "No idea." });
    await say(chat.id, "Where are the tulip bulbs, again?");
    expect(JSON.stringify(fake.requests[0]?.body)).not.toContain("notes record");

    await call("PATCH", `/api/projects/${own.id}`, { tag: "" });
    expect((await json(await call("GET", `/api/projects/${own.id}`), Records)).recordCount).toBe(0);
    expect((await call("DELETE", `/api/projects/${own.id}`)).status).toBe(204);
  });

  test("an unknown project or artifact is a 404", async () => {
    const missing = "00000000-0000-7000-8000-000000000000";
    expect((await call("GET", `/api/projects/${missing}`)).status).toBe(404);
    expect((await call("POST", "/api/conversations", { projectId: missing })).status).toBe(404);
    expect(
      (await call("POST", `/api/projects/${projectId}/files`, { artifactIds: [missing] })).status,
    ).toBe(404);
    expect((await call("DELETE", `/api/projects/${projectId}/files/${missing}`)).status).toBe(404);
  });

  test("a deleted project leaves ordinary chats and comes back with them", async () => {
    expect((await call("DELETE", `/api/projects/${projectId}`)).status).toBe(204);
    expect((await call("GET", `/api/projects/${projectId}`)).status).toBe(404);
    const { conversations } = await json(await call("GET", "/api/conversations"), Chats);
    expect(conversations.find((chat) => chat.id === chatId)?.project).toBeNull();
    expect((await call("PATCH", `/api/conversations/${chatId}`, { mode: "clean" })).status).toBe(
      200,
    );
    expect((await call("POST", `/api/projects/${projectId}/restore`)).status).toBe(200);
    expect(await detail(projectId)).toMatchObject({
      chats: [{ id: chatId, mode: "hub" }],
      files: [{ id: fileId }],
      memory: null,
    });
  });

  test("writes are in the audit and deleting all data removes the projects", async () => {
    expect((await call("DELETE", `/api/projects/${projectId}/files/${fileId}`)).status).toBe(204);
    const logged = await api.admin.query(
      "SELECT DISTINCT action FROM audit_log WHERE action LIKE 'project.%' ORDER BY action",
    );
    expect(logged.rows.map((row) => row.action)).toEqual([
      "project.create",
      "project.delete",
      "project.file.add",
      "project.file.remove",
      "project.restore",
      "project.update",
    ]);
    const deleted = await call("POST", "/api/data/delete", { scope: "all", confirm: "удалить" });
    expect(deleted.status).toBe(200);
    const left = await api.admin.query("SELECT count(*)::int AS n FROM project");
    expect(left.rows[0]?.n).toBe(0);
  });
});
