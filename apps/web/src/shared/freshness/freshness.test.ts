import { describe, expect, test } from "bun:test";
import { freshnessOf, type ShownQuery } from "./freshness.ts";

const query = (id: string, state: Partial<ShownQuery["state"]> = {}): ShownQuery => ({
  queryKey: [{ _id: id }],
  state: { data: {}, dataUpdatedAt: 2_000, status: "success", fetchStatus: "idle", ...state },
});

describe("freshnessOf", () => {
  test("says nothing while the hub answers", () => {
    expect(freshnessOf([query("listJobs")], { online: true, catchingUp: false })).toEqual({
      kind: "live",
    });
  });

  test("dates the screen by its oldest figures, not by what the frame read once", () => {
    const shown = [
      query("listJobs", { dataUpdatedAt: 5_000 }),
      query("listNotifications", { dataUpdatedAt: 7_000 }),
      query("getProfile", { dataUpdatedAt: 1_000 }),
    ];
    expect(freshnessOf(shown, { online: false, catchingUp: false })).toEqual({
      kind: "offline",
      since: 5_000,
      missing: false,
    });
  });

  test("tells when a part of the screen was never received", () => {
    const shown = [
      query("listJobs", { data: undefined, status: "pending", fetchStatus: "paused" }),
    ];
    expect(freshnessOf(shown, { online: false, catchingUp: false })).toEqual({
      kind: "offline",
      since: null,
      missing: true,
    });
  });

  test("keeps the date until the screen has been asked for anew", () => {
    expect(freshnessOf([query("listJobs")], { online: true, catchingUp: true })).toMatchObject({
      kind: "refreshing",
      since: 2_000,
    });
  });
});
