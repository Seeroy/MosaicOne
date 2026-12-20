import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";

const File = z.object({
  path: z.string(),
  content: z.string(),
  alwaysInContext: z.boolean(),
  versions: z.array(z.object({ id: z.string(), content: z.string(), source: z.string() })),
});
const List = z.object({
  files: z.array(z.object({ path: z.string(), summary: z.string(), alwaysInContext: z.boolean() })),
});

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const written = async (body: object) => await (await call("PUT", "/memory/file", body)).json();

describe("memory for the owner", () => {
  test("a file is written, edited with history, restored and removed", async () => {
    expect(
      (
        await call("PUT", "/memory/file", {
          path: "about-me.md",
          content: "I live in Acme City",
          alwaysInContext: true,
        })
      ).status,
    ).toBe(200);
    expect(
      (await call("PUT", "/memory/file", { path: "about-me.md", content: "I live in Acme Town" }))
        .status,
    ).toBe(200);

    const listed = List.parse(await (await call("GET", "/memory/files")).json());
    expect(listed.files).toEqual([
      expect.objectContaining({
        path: "about-me.md",
        summary: "I live in Acme Town",
        alwaysInContext: true,
      }),
    ]);

    const file = File.parse(await (await call("GET", "/memory/file?path=about-me.md")).json());
    expect(file.content).toBe("I live in Acme Town");
    // each version is the text a write produced, so the newest is the current one
    expect(file.versions.map((version) => version.content)).toEqual([
      "I live in Acme Town",
      "I live in Acme City",
    ]);

    const restored = await call("POST", "/memory/restore", {
      path: "about-me.md",
      versionId: file.versions[1]?.id,
    });
    expect(restored.status).toBe(200);
    const after = File.parse(await (await call("GET", "/memory/file?path=about-me.md")).json());
    expect(after.content).toBe("I live in Acme City");
    expect(after.versions[0]).toMatchObject({ content: "I live in Acme City", source: "restore" });

    expect((await call("DELETE", "/memory/file?path=about-me.md")).status).toBe(204);
    expect((await call("GET", "/memory/file?path=about-me.md")).status).toBe(404);
    expect((await call("DELETE", "/memory/file?path=about-me.md")).status).toBe(404);
  });

  test("the files of the owner's basics join the prompt from the start, unless told otherwise", async () => {
    expect(await written({ path: "routines.md", content: "gym on Tuesdays" })).toMatchObject({
      alwaysInContext: true,
    });
    expect(
      await written({ path: "preferences.md", content: "short answers", alwaysInContext: false }),
    ).toMatchObject({ alwaysInContext: false });
    expect(await written({ path: "people.md", content: "Alex" })).toMatchObject({
      alwaysInContext: false,
    });
    for (const path of ["routines.md", "preferences.md", "people.md"])
      await call("DELETE", `/memory/file?path=${path}`);
  });

  test("a bad path is refused and a version of another file cannot be restored", async () => {
    expect((await call("PUT", "/memory/file", { path: "../etc.md", content: "x" })).status).toBe(
      400,
    );
    await call("PUT", "/memory/file", { path: "a.md", content: "one" });
    await call("PUT", "/memory/file", { path: "a.md", content: "two" });
    await call("PUT", "/memory/file", { path: "b.md", content: "other" });
    const a = File.parse(await (await call("GET", "/memory/file?path=a.md")).json());
    expect(
      (await call("POST", "/memory/restore", { path: "b.md", versionId: a.versions[1]?.id }))
        .status,
    ).toBe(404);
  });

  test("the library never shows or touches a memory file", async () => {
    await call("PUT", "/memory/file", { path: "secret.md", content: "Alex prefers tea" });
    const row = await api.admin.query("SELECT id FROM artifact WHERE memory_path = 'secret.md'");
    const id = String(row.rows[0]?.id);
    const Library = z.object({ items: z.array(z.object({ id: z.string() })), total: z.number() });
    const listed = Library.parse(await (await call("GET", "/artifacts?q=tea")).json());
    expect(listed.total).toBe(0);
    expect((await call("GET", `/artifacts/${id}`)).status).toBe(404);
    expect((await call("GET", `/artifacts/${id}/versions`)).status).toBe(404);
    expect((await call("GET", `/artifacts/${id}/download`)).status).toBe(404);
    expect((await call("PATCH", `/artifacts/${id}`, { title: "x" })).status).toBe(404);
    expect((await call("POST", `/artifacts/${id}/versions`, { content: "x" })).status).toBe(404);
    const bulk = await call("POST", "/artifacts/bulk", { action: "trash", ids: [id] });
    expect(await bulk.json()).toEqual({ affected: 0 });
    const usage = z
      .object({ usedBytes: z.number(), artifacts: z.number() })
      .parse(await (await call("GET", "/artifacts/usage")).json());
    expect(usage).toEqual({ usedBytes: 0, artifacts: 0 });
    expect((await call("GET", "/memory/file?path=secret.md")).status).toBe(200);
  });
});
