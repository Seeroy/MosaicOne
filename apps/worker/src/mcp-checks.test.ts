import { describe, expect, test } from "bun:test";
import { createScopedClient } from "@mosaic/core";
import { type McpCheckDeps, processMcpCheck } from "./mcp-checks.ts";

const ID = "018f0000-0000-7000-8000-000000000001";
const job = { userId: ID, serverId: ID, checkId: ID };

function depsOf(): { deps: McpCheckDeps; connected: string[] } {
  const connected: string[] = [];
  return {
    connected,
    deps: {
      // never queried: the account check is given to the handler by the test
      prisma: createScopedClient("postgres://nobody:nothing@127.0.0.1:1/none"),
      extensions: {
        serversFor: async () => {
          connected.push("servers");
          return null;
        },
      },
      redisUrl: "redis://unused",
      log: () => undefined,
    },
  };
}

describe("mcp checks", () => {
  test("a blocked or deleted account connects to nothing", async () => {
    const { deps, connected } = depsOf();
    await processMcpCheck(deps, job, async () => false);
    expect(connected).toEqual([]);
  });

  test("an active account is checked", async () => {
    const { deps, connected } = depsOf();
    await processMcpCheck(deps, job, async () => true);
    expect(connected).toEqual(["servers"]);
  });
});
