import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createThemeTools } from "@mosaic/agent";
import { createScopedClient, runAsUser } from "@mosaic/core";
import { z } from "zod";
import { FontLibrary, MemoryArtifactStorage } from "@mosaic/artifacts";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";

const List = z.object({
  builtIn: z.record(z.string(), z.unknown()),
  themes: z.array(z.object({ id: z.string(), name: z.string() })),
  packaged: z.array(z.object({ module: z.string(), id: z.string() })),
  activeId: z.string().nullable(),
});
const Style = z.object({ id: z.string().nullable(), css: z.string() });

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("themes", () => {
  test("the size of the text of chats is kept for the owner and written to the journal", async () => {
    const ChatText = z.object({ size: z.string() });
    const read = async (): Promise<string> =>
      ChatText.parse(await (await call("GET", "/appearance/chat-text")).json()).size;
    expect(await read()).toBe("medium");
    expect((await call("PUT", "/appearance/chat-text", { size: "xlarge" })).status).toBe(200);
    expect(await read()).toBe("xlarge");
    expect((await call("PUT", "/appearance/chat-text", { size: "giant" })).status).toBe(400);
    const journal = await (await call("GET", "/audit?category=settings")).json();
    expect(JSON.stringify(journal)).toContain("appearance.chat-text");
  });

  test("a copy of Amber is put on, changes the stylesheet and gives way when removed", async () => {
    const start = List.parse(await (await call("GET", "/themes")).json());
    expect(start).toMatchObject({ themes: [], packaged: [], activeId: null });
    expect(Style.parse(await (await call("GET", "/themes/active")).json()).css).toBe("");

    const made = await call("POST", "/themes", { name: "Acme", tokens: start.builtIn });
    expect(made.status).toBe(201);
    const { id } = z.object({ id: z.string() }).parse(await made.json());
    expect((await call("PUT", "/themes/active", { id })).status).toBe(200);
    expect(Style.parse(await (await call("GET", "/themes/active")).json()).css).toContain(
      "--accent:#f5a623",
    );

    expect((await call("DELETE", `/themes/${id}`)).status).toBe(200);
    expect(Style.parse(await (await call("GET", "/themes/active")).json())).toEqual({
      id: null,
      css: "",
    });
  });

  test("a theme the agent makes is put on at once and Undo takes it away", async () => {
    const prisma = createScopedClient(api.databaseUrl);
    const userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
    // nothing here asks for a font, so the library is never reached
    const fonts = new FontLibrary(new MemoryArtifactStorage(), () =>
      Promise.reject(new Error("offline")),
    );
    const tool = createThemeTools(prisma, fonts).find((item) => item.name === "themes_create");
    const context = { userId, locale: "ru", timeZone: "UTC" };
    const input = tool?.input.parse({ name: "Paper", tokens: { dark: { fg: "#202020" } } });
    await runAsUser(userId, { type: "user", id: userId }, async () => {
      const output = await tool?.run(input, context);
      expect(output).toMatchObject({ applied: true, correctedForContrast: 2 });
      expect(Style.parse(await (await call("GET", "/themes/active")).json()).id).not.toBeNull();
      await tool?.undo?.(input, context, output);
    });
    expect(List.parse(await (await call("GET", "/themes")).json())).toMatchObject({
      themes: [],
      activeId: null,
    });
    await prisma.$disconnect();
  });

  test("a value that is not a colour is refused, an unknown theme is a 404", async () => {
    const { builtIn } = List.parse(await (await call("GET", "/themes")).json());
    const hostile = { ...builtIn, dark: { bg: "red}body{display:none" } };
    expect((await call("POST", "/themes", { name: "Bad", tokens: hostile })).status).toBe(400);
    const nobody = "01a227a9-c540-750d-9497-9565d6a3dca6";
    expect((await call("PUT", "/themes/active", { id: nobody })).status).toBe(404);
  });
});
