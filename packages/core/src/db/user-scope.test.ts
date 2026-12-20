import { describe, expect, test } from "bun:test";
import { runAsUser } from "../context/request-context.ts";
import { createScopedClient } from "./user-scope.ts";

// nothing here reaches the database: the scope refuses before the query is sent
const prisma = createScopedClient("postgres://nobody:nothing@127.0.0.1:1/none");
const ME = "018f0000-0000-7000-8000-000000000001";
const OTHER = "018f0000-0000-7000-8000-000000000002";
const ID = "018f0000-0000-7000-8000-0000000000aa";

const as = <T>(run: () => Promise<T>): Promise<T> => runAsUser(ME, { type: "user", id: ME }, run);

describe("scoped client", () => {
  test("an update cannot hand a row to another account", async () => {
    await expect(
      as(() => prisma.message.update({ where: { id: ID }, data: { userId: OTHER } })),
    ).rejects.toThrow("may not change the owner");
    await expect(
      as(() => prisma.message.updateMany({ where: {}, data: { userId: OTHER } })),
    ).rejects.toThrow("may not change the owner");
  });

  test("not even to the same account, nor through a relation", async () => {
    await expect(
      as(() => prisma.message.update({ where: { id: ID }, data: { userId: ME } })),
    ).rejects.toThrow("may not change the owner");
    await expect(
      as(() =>
        prisma.message.update({ where: { id: ID }, data: { user: { connect: { id: OTHER } } } }),
      ),
    ).rejects.toThrow("may not change the owner");
  });

  test("the update side of an upsert is held to the same rule", async () => {
    const create = {
      userId: ME,
      conversationId: ID,
      role: "user",
      channel: "web",
      text: "x",
    } as const;
    await expect(
      as(() => prisma.message.upsert({ where: { id: ID }, create, update: { userId: OTHER } })),
    ).rejects.toThrow("may not change the owner");
  });
});
