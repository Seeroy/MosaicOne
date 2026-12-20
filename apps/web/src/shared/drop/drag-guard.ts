import { carriesFiles } from "./file-drag.ts";

let ownDrag = false;

/** A picture dragged from the page also claims to carry files */
export function isOutsideFileDrag(types: ArrayLike<string> | undefined): boolean {
  return !ownDrag && carriesFiles(types);
}

function isFileInput(target: EventTarget | null): boolean {
  return (
    target !== null &&
    "tagName" in target &&
    target.tagName === "INPUT" &&
    "type" in target &&
    target.type === "file"
  );
}

interface Transfer {
  types: ArrayLike<string>;
  dropEffect: string;
}

const isTransfer = (value: unknown): value is Transfer =>
  typeof value === "object" && value !== null && "types" in value && "dropEffect" in value;

const transferOf = (event: Event): Transfer | null =>
  "dataTransfer" in event && isTransfer(event.dataTransfer) ? event.dataTransfer : null;

const started = (event: Event): void => {
  if (!event.defaultPrevented) ownDrag = true;
};

const ended = (): void => {
  ownDrag = false;
};

const refuse = (event: Event): void => {
  const transfer = transferOf(event);
  // a prevented event belongs to a drop zone
  if (transfer === null || event.defaultPrevented || isFileInput(event.target)) return;
  if (!isOutsideFileDrag(transfer.types)) return;
  event.preventDefault();
  transfer.dropEffect = "none";
};

const dropped = (event: Event): void => {
  refuse(event);
  ended();
};

// bubbling, so every zone has had its say; a press means no drag is left over
const LISTENERS = [
  ["dragstart", started, false],
  ["dragend", ended, false],
  ["pointerdown", ended, true],
  ["dragover", refuse, false],
  ["drop", dropped, false],
] as const;

/** Stops the browser from opening a file dropped past every drop zone, returns the cleanup */
export function guardFileDrops(target: EventTarget): () => void {
  for (const [type, listener, capture] of LISTENERS) {
    target.addEventListener(type, listener, capture);
  }
  return () => {
    for (const [type, listener, capture] of LISTENERS) {
      target.removeEventListener(type, listener, capture);
    }
    ended();
  };
}
