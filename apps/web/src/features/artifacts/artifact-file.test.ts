import { describe, expect, test } from "bun:test";
import { artifactFileProblem, MAX_ARTIFACT_FILE_BYTES } from "./artifact-file.ts";

describe("artifactFileProblem", () => {
  test("refuses only a file over the limit", () => {
    expect(artifactFileProblem({ size: MAX_ARTIFACT_FILE_BYTES })).toBeNull();
    expect(artifactFileProblem({ size: MAX_ARTIFACT_FILE_BYTES + 1 })?.code).toBe(
      "ARTIFACT_TOO_LARGE",
    );
  });
});
