import { afterEach, expect, test } from "bun:test";
import { isValidElement } from "react";
import { defineModal, type ModalComponentProps } from "./define-modal.tsx";
import { closeAllModals, removeModal, topModalKey, useModalStore } from "./store.ts";

const Window = (_props: ModalComponentProps<{ name: string }, string>): null => null;
const rename = defineModal<{ name: string }, string>({ id: "test/rename", component: Window });

/** The props the window on top would be drawn with */
function top(): ModalComponentProps<{ name: string }, string> {
  const { stack } = useModalStore.getState();
  const entry = stack.find((item) => item.key === topModalKey(stack));
  const element = entry?.render({ open: true, isTop: true });
  if (!isValidElement<ModalComponentProps<{ name: string }, string>>(element)) {
    throw new Error("no window is open");
  }
  return element.props;
}

afterEach(() => {
  closeAllModals();
  for (const entry of useModalStore.getState().stack) removeModal(entry.key);
});

test("open resolves with the result the window closed with", async () => {
  const result = rename.open({ name: "Acme" });
  expect(top().name).toBe("Acme");
  top().modal.close("Acme 2");
  expect(await result).toBe("Acme 2");
});

test("Escape on the top window resolves with null, once", async () => {
  const result = rename.open({ name: "Acme" });
  const { modal } = top();
  modal.rootProps.onOpenChange(false);
  modal.close("late");
  expect(await result).toBeNull();
});

test("opening a single window again dismisses the one before", async () => {
  const first = rename.open({ name: "first" });
  void rename.open({ name: "second" });
  expect(await first).toBeNull();
  expect(top().name).toBe("second");
});

test("a window leaves the stack when its exit animation ends", () => {
  void rename.open({ name: "Acme" });
  const { modal } = top();
  modal.close(null);
  modal.rootProps.onOpenChangeComplete(false);
  expect(useModalStore.getState().stack).toHaveLength(0);
});
