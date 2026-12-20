import type { ToolLabel } from "./tool.ts";
import { clipLine } from "./time.ts";

/** The label in the owner's language, followed by what the call is about: "New task: buy milk" */
export function callLine(label: ToolLabel, locale: string, about?: string | null): string {
  const name = locale === "en" ? label.en : label.ru;
  const detail = about === undefined || about === null ? "" : clipLine(about);
  return detail === "" ? name : `${name}: ${detail}`;
}
