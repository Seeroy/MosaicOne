import { afterEach, describe, expect, test } from "bun:test";
import type { MutationMeta } from "@tanstack/react-query";
import { toastStore } from "../toast/toast-store.ts";
import { INLINE_ERROR, OWN_FEEDBACK, QUIET_SUCCESS } from "./mutation-feedback.ts";
import { createQueryClient } from "./query-client.ts";

afterEach(() => toastStore.clear());

const refusal = { code: "AI_PROVIDER_AUTH" };

async function run(answer: "saved" | "refused", meta?: MutationMeta): Promise<void> {
  const client = createQueryClient(() => "Saved");
  const mutation = client.getMutationCache().build(client, {
    mutationFn: async () => {
      if (answer === "refused") throw refusal;
    },
    ...(meta && { meta }),
  });
  await mutation.execute(undefined).catch(() => undefined);
}

const shown = (): string[] =>
  toastStore.snapshot().map((toast) => toast.problem?.code ?? toast.message);

describe("mutation feedback", () => {
  test("a mutation that says nothing of its own gets both toasts", async () => {
    await run("saved");
    await run("refused");
    expect(shown()).toEqual(["Saved", "AI_PROVIDER_AUTH"]);
  });

  test("a screen may word the success itself", async () => {
    await run("saved", { success: "Provider added" });
    expect(shown()).toEqual(["Provider added"]);
  });

  test("a switch reports only the refusal, a form only the success", async () => {
    await run("saved", QUIET_SUCCESS);
    await run("refused", INLINE_ERROR);
    expect(shown()).toEqual([]);
    await run("refused", QUIET_SUCCESS);
    await run("saved", INLINE_ERROR);
    expect(shown()).toEqual(["AI_PROVIDER_AUTH", "Saved"]);
  });

  test("a screen with its own feedback gets no toast at all", async () => {
    await run("saved", OWN_FEEDBACK);
    await run("refused", OWN_FEEDBACK);
    expect(shown()).toEqual([]);
  });
});
