import { describe, expect, test } from "bun:test";
import { describeDevice, isPhone } from "./device.ts";

describe("describeDevice", () => {
  test("names the browser and the system", () => {
    expect(
      describeDevice(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36 Edg/141.0",
      ),
    ).toBe("Edge · macOS");
    expect(
      describeDevice(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("Safari · iPhone");
  });

  test("keeps an unknown agent and reports a missing one", () => {
    expect(describeDevice("curl/8.0")).toBe("curl/8.0");
    expect(describeDevice(null)).toBeNull();
    expect(isPhone(null)).toBe(false);
  });
});
