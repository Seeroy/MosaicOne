import { describe, expect, test } from "bun:test";
import type { HomePageStatus } from "@mosaic/api-client";
import { reviewOf } from "./review";

const status = (versionId: string, digest = "a"): HomePageStatus => ({
  widgetId: "own.018f0000-0000-7000-8000-000000000002",
  title: "Acme",
  artifactId: "018f0000-0000-7000-8000-000000000001",
  page: { versionId, version: 1, html: `<p>${versionId}</p>` },
  requests: [],
  digest,
  access: "needed",
  changed: false,
});

describe("the state a consent card shows", () => {
  test("stays what was shown when another version or list of data arrives", () => {
    const first = status("v1");
    for (const newer of [status("v2"), status("v1", "b")]) {
      const review = reviewOf(first, newer);
      expect(review).toEqual({ held: first, shown: first, outdated: true });
    }
    expect(reviewOf(first, status("v1"))).toMatchObject({ outdated: false });
  });

  test("holds nothing once the owner has decided or the page is gone", () => {
    const granted: HomePageStatus = { ...status("v2"), access: "granted" };
    expect(reviewOf(status("v1"), granted)).toEqual({
      held: null,
      shown: granted,
      outdated: false,
    });
    expect(reviewOf(status("v1"), { ...status("v1"), page: null })).toMatchObject({ held: null });
  });
});
