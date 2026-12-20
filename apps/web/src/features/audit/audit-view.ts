import type { AuditEntry } from "@mosaic/api-client";
import { z } from "zod";

export type Performer = "owner" | "agent" | "system" | "module" | "administrator";
export type Status = "done" | "saved" | "undone" | "declined" | "failed" | "system";

export const performerOf = (actor: string): Performer =>
  actor === "owner" || actor === "agent" || actor === "module" || actor === "administrator"
    ? actor
    : "system";

export function statusOf(
  entry: Pick<AuditEntry, "action" | "actor" | "changes" | "error" | "result">,
): Status {
  if (entry.result === "failed") return entry.error === "declined" ? "declined" : "failed";
  if (entry.action.endsWith(".undo")) return "undone";
  if (entry.action.endsWith(".decline") || entry.action.endsWith(".declined")) return "declined";
  const performer = performerOf(entry.actor);
  if (performer === "system" || performer === "module" || performer === "administrator")
    return "system";
  return entry.changes.length > 0 ? "saved" : "done";
}

const VERBS = [
  "create",
  "created",
  "update",
  "updated",
  "delete",
  "deleted",
  "remove",
  "complete",
  "reopen",
  "archive",
  "restore",
  "snooze",
  "pin",
] as const;
type Verb = (typeof VERBS)[number];

const isVerb = (value: string): value is Verb => VERBS.some((verb) => verb === value);

/** What an action code says: a label of its own, a verb on a module, or a bare route */
export type ActionName =
  | { kind: "known"; key: string }
  | { kind: "verb"; verb: Verb; module: string }
  | { kind: "route"; method: "add" | "change" | "delete" }
  | { kind: "raw" };

const ROUTE = /^(GET|POST|PUT|PATCH|DELETE) \//;

export function actionName(action: string, known: (key: string) => boolean): ActionName {
  const route = ROUTE.exec(action)?.[1];
  if (route)
    return {
      kind: "route",
      method: route === "DELETE" ? "delete" : route === "POST" ? "add" : "change",
    };
  const key = action.replaceAll(".", "_");
  if (known(key)) return { kind: "known", key };
  const [head, module, ...rest] = action.split(".");
  if ((head === "tool" || head === "draft" || head === "module") && module) {
    // "tool.tasks.create.undo": the status already says it was undone
    const verb = rest.filter((part) => !/^(undo|declined?|save)$/.test(part)).at(-1);
    if (verb && isVerb(verb)) return { kind: "verb", verb, module };
  }
  return { kind: "raw" };
}

const Details = z.object({
  input: z.record(z.string(), z.unknown()),
});

/** older tool entries keep the tool name in place of the target */
export function subjectOf(
  entry: Pick<AuditEntry, "resourceName" | "resourceType" | "details">,
): string | null {
  const tool = entry.resourceType === "tool_call" || entry.resourceType === "module_draft";
  const name = entry.resourceName;
  if (name && !(tool && /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/.test(name))) return name;
  const input = Details.safeParse(entry.details).data?.input;
  if (!input) return null;
  for (const key of ["title", "name", "text", "path"]) {
    const value = input[key];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return null;
}

/** Expects entries sorted newest first */
export function byDay<T extends { createdAt: Date | string }>(
  entries: readonly T[],
): Array<{ day: Date; entries: T[] }> {
  const days: Array<{ day: Date; entries: T[] }> = [];
  for (const entry of entries) {
    const at = new Date(entry.createdAt);
    const day = new Date(at.getFullYear(), at.getMonth(), at.getDate());
    const last = days.at(-1);
    if (last && last.day.getTime() === day.getTime()) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}
