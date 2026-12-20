import { afterEach, describe, expect, test } from "bun:test";
import { toastStore } from "./toast-store.ts";

afterEach(() => toastStore.clear());

describe("toastStore", () => {
  test("shows a message; a dismissed one leaves first and is taken away after", async () => {
    const id = toastStore.show("Saved");
    expect(toastStore.snapshot().map((toast) => toast.message)).toEqual(["Saved"]);
    toastStore.dismiss(id);
    expect(toastStore.snapshot().map((toast) => toast.leaving)).toEqual([true]);
    await Bun.sleep(300);
    expect(toastStore.snapshot()).toEqual([]);
  });

  test("keeps at most four, the oldest goes first, and tells subscribers", () => {
    let calls = 0;
    const stop = toastStore.subscribe(() => {
      calls += 1;
    });
    for (const text of ["a", "b", "c", "d", "e"]) toastStore.show(text);
    expect(toastStore.snapshot().map((toast) => toast.message)).toEqual(["b", "c", "d", "e"]);
    expect(calls).toBe(5);
    stop();
  });

  test("the same notice twice is one, a notice with a button is never merged", () => {
    toastStore.show("Saved");
    toastStore.show("Saved");
    toastStore.fail({ code: "NETWORK" });
    toastStore.fail({ code: "NETWORK" });
    toastStore.fail({ code: "INTERNAL" });
    toastStore.show("Deleted", { label: "Undo", onClick: () => {} });
    toastStore.show("Deleted", { label: "Undo", onClick: () => {} });
    expect(toastStore.snapshot().map((toast) => toast.problem?.code ?? toast.message)).toEqual([
      "NETWORK",
      "INTERNAL",
      "Deleted",
      "Deleted",
    ]);
  });

  test("an action is kept on the toast", () => {
    let pressed = false;
    toastStore.show("Deleted", { label: "Undo", onClick: () => (pressed = true) });
    toastStore.snapshot()[0]?.action?.onClick();
    expect(pressed).toBe(true);
  });

  test("an error stays until closed, the countdown of the rest starts over after a hold", () => {
    const failed = toastStore.fail({ code: "NETWORK" });
    const saved = toastStore.show("Saved");
    toastStore.hold(saved);
    toastStore.release(saved);
    expect(toastStore.snapshot().map((toast) => [toast.id, toast.duration, toast.round])).toEqual([
      [failed, null, 0],
      [saved, 6_000, 1],
    ]);
    expect(toastStore.snapshot()[0]?.problem?.code).toBe("NETWORK");
  });
});
