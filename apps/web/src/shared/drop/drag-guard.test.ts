import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { guardFileDrops, isOutsideFileDrag } from "./drag-guard.ts";

let page: EventTarget;
let stop: () => void;

beforeEach(() => {
  page = new EventTarget();
  stop = guardFileDrops(page);
});
afterEach(() => stop());

function drag(type: string, types: string[], { taken = false } = {}) {
  const transfer = { types, dropEffect: "copy" };
  const event = Object.assign(new Event(type, { cancelable: true }), { dataTransfer: transfer });
  if (taken) event.preventDefault();
  page.dispatchEvent(event);
  return { prevented: event.defaultPrevented, effect: transfer.dropEffect };
}

describe("guardFileDrops", () => {
  test("refuses a file dropped past every zone", () => {
    expect(drag("dragover", ["Files"])).toEqual({ prevented: true, effect: "none" });
    expect(drag("drop", ["Files"]).prevented).toBe(true);
  });

  test("leaves a zone's drop and dragged text alone", () => {
    expect(drag("dragover", ["Files"], { taken: true }).effect).toBe("copy");
    expect(drag("dragover", ["text/plain"]).prevented).toBe(false);
  });

  test("ignores what is dragged from the page itself until the drag ends", () => {
    page.dispatchEvent(new Event("dragstart"));
    expect(isOutsideFileDrag(["Files"])).toBe(false);
    expect(drag("dragover", ["Files"]).prevented).toBe(false);
    page.dispatchEvent(new Event("dragend"));
    expect(isOutsideFileDrag(["Files"])).toBe(true);
  });

  test("forgets a drag that never reported its end", () => {
    page.dispatchEvent(new Event("dragstart"));
    page.dispatchEvent(new Event("pointerdown"));
    expect(isOutsideFileDrag(["Files"])).toBe(true);
  });
});
