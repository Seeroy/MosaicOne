import { expect, test } from "bun:test";
import { type HubRelease, newerRelease } from "./hub-releases.ts";

const release = (version: string, prerelease = false): HubRelease => ({
  version,
  name: null,
  notes: "",
  url: "https://example.test",
  publishedAt: null,
  prerelease,
});

test("the highest stable version above the running one is the newer one", () => {
  const releases = [
    release("1.2.0"),
    release("1.10.0"),
    release("2.0.0", true),
    release("nightly"),
  ];
  expect(newerRelease(releases, "1.0.0")?.version).toBe("1.10.0");
  expect(newerRelease(releases, "1.10.0")).toBeNull();
  expect(newerRelease([], "1.0.0")).toBeNull();
});
