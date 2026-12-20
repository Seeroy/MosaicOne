// browser toolbars come and go by less than this, a keyboard takes more
const KEYBOARD_PX = 150;

const NOT_TYPED = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "radio",
  "range",
  "reset",
  "submit",
]);

export function takesText(field: {
  tagName: string;
  type?: unknown;
  isContentEditable?: unknown;
}): boolean {
  if (field.isContentEditable === true || field.tagName === "TEXTAREA") return true;
  return field.tagName === "INPUT" && !NOT_TYPED.has(String(field.type));
}

export const keyboardOpen = (typing: boolean, height: number, tallest: number): boolean =>
  typing && tallest - height > KEYBOARD_PX;
