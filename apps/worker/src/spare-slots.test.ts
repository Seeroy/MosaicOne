import { describe, expect, test } from "bun:test";
import { SpareSlots } from "./spare-slots.ts";

function consumers() {
  const made: Array<{ closed: number; finish(): void }> = [];
  const slots = new SpareSlots(
    () => {
      const done = Promise.withResolvers<void>();
      const entry = { closed: 0, finish: () => done.resolve() };
      made.push(entry);
      return {
        close: () => {
          entry.closed += 1;
          return done.promise;
        },
      };
    },
    () => undefined,
  );
  return { made, slots };
}

describe("spare run slots", () => {
  test("a wait opens a consumer and its end closes it once", () => {
    const { made, slots } = consumers();
    const back = slots.lend();
    expect(made).toHaveLength(1);
    back();
    back();
    expect(made[0]?.closed).toBe(1);
  });

  test("the extra slots are limited until a closed one has finished its job", async () => {
    const { made, slots } = consumers();
    const lent = Array.from({ length: 10 }, () => slots.lend());
    expect(made).toHaveLength(8);
    lent[0]?.();
    slots.lend();
    expect(made).toHaveLength(8);
    made[0]?.finish();
    await Bun.sleep(1);
    slots.lend();
    expect(made).toHaveLength(9);
  });

  test("closing waits for every consumer and lends nothing more", async () => {
    const { made, slots } = consumers();
    slots.lend();
    slots.lend();
    let done = false;
    const closing = (async (): Promise<void> => {
      await slots.close();
      done = true;
    })();
    await Bun.sleep(1);
    expect(done).toBe(false);
    for (const entry of made) entry.finish();
    await closing;
    slots.lend();
    expect(made).toHaveLength(2);
  });
});
