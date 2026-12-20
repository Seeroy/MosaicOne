import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { type DomainEvent, defineEvent, isEvent } from "./define-event.ts";

const NoteCreated = defineEvent("notes.created", 1, z.object({ noteId: z.uuid() }));

const event = (payload: unknown, type = "notes.created", version = 1): DomainEvent => ({
  id: "01a227a9-c540-750d-9497-9565d6a3dca6",
  type,
  version,
  userId: "01a227a9-c540-750d-9497-9565d6a3dca7",
  actor: { type: "system" },
  source: { module: "notes" },
  occurredAt: new Date(),
  payload,
});

describe("defineEvent", () => {
  test("rejects types that are not module.action", () => {
    expect(() => defineEvent("NoteCreated", 1, z.object({}))).toThrow(/module.action/);
  });

  test("rejects a version below one", () => {
    expect(() => defineEvent("notes.created", 0, z.object({}))).toThrow(/version/);
  });
});

describe("isEvent", () => {
  test("matches by type and version and parses the payload", () => {
    const incoming = event({ noteId: "01a227a9-c540-750d-9497-9565d6a3dca6" });
    expect(isEvent(incoming, NoteCreated)).toBe(true);
  });

  test("ignores other versions of the same type", () => {
    expect(isEvent(event({}, "notes.created", 2), NoteCreated)).toBe(false);
  });

  test("throws on a payload that does not match its schema", () => {
    expect(() => isEvent(event({ noteId: 42 }), NoteCreated)).toThrow(/invalid payload/);
  });
});
