import { isTyping } from "../../shared/keys/is-typing.ts";

const SEQUENCE_MS = 1_200;

export interface Pressed {
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  timeStamp: number;
  defaultPrevented: boolean;
  target: EventTarget | null;
}

// the calendar and the screens of modules have their own "C"
const ownsC = (pathname: string): boolean =>
  pathname.startsWith("/calendar") || pathname.startsWith("/m/");

/** Cmd+J opens "Ask", `C` opens "Create", `[` folds the sidebar, the `C` of "G C" is ignored */
export function createKeyOf(): (
  event: Pressed,
  pathname: string,
) => "ask" | "create" | "sidebar" | null {
  let armedAt = Number.NEGATIVE_INFINITY;
  return (event, pathname) => {
    if ((event.metaKey || event.ctrlKey) && event.code === "KeyJ") return "ask";
    if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return null;
    const armed = event.timeStamp - armedAt < SEQUENCE_MS;
    armedAt = event.code === "KeyG" ? event.timeStamp : Number.NEGATIVE_INFINITY;
    if (event.code === "BracketLeft") return event.defaultPrevented ? null : "sidebar";
    if (event.code !== "KeyC" || armed || event.defaultPrevented || ownsC(pathname)) return null;
    return "create";
  };
}
