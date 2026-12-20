import { describe, expect, test } from "bun:test";
import { AiErrors } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import { transcribeLater, type VoiceLaterJob, type VoiceLaterPorts } from "./voice-later.ts";

const job: VoiceLaterJob = {
  userId: "01940000-0000-7000-8000-000000000001",
  noteId: "note-1",
  telegramFileId: "voice-1",
  pendingTitle: "Voice at 10:42 · not transcribed",
  pendingText: "Nothing could transcribe it. File: voice-1",
  doneTitle: "Voice at 10:42",
  keptText: "File: voice-1",
};

type Told = Parameters<VoiceLaterPorts["tell"]>[0];

function fakes(options: {
  note?: { title: string; body: string } | null;
  transcribe?: () => Promise<string>;
}) {
  const updates: Array<{ id: string; title: string; body: string }> = [];
  const told: Told[] = [];
  const downloads: string[] = [];
  const note =
    options.note === undefined ? { title: job.pendingTitle, body: job.pendingText } : options.note;
  const ports: VoiceLaterPorts = {
    findNote: async () => note,
    download: async (fileId) => {
      downloads.push(fileId);
      return new Uint8Array([1]);
    },
    transcribe: options.transcribe ?? (async () => "buy milk"),
    updateNote: async (id, changed) => {
      updates.push({ id, ...changed });
    },
    tell: async (result) => {
      told.push(result);
    },
  };
  return { ports, updates, told, downloads };
}

const failing = (error: Error) => async (): Promise<string> => {
  throw error;
};

describe("a voice message transcribed later", () => {
  test("the transcript takes the place of the mark and the owner is told", async () => {
    const world = fakes({});
    expect(await transcribeLater(world.ports, job, false)).toBe("done");
    expect(world.downloads).toEqual(["voice-1"]);
    expect(world.updates).toEqual([
      { id: "note-1", title: "Voice at 10:42", body: "buy milk\n\nFile: voice-1" },
    ]);
    expect(world.told).toEqual([{ kind: "done", text: "buy milk" }]);
  });

  test("what the owner has written in the note stays", async () => {
    const world = fakes({ note: { title: "Shopping", body: "my own words" } });
    await transcribeLater(world.ports, job, false);
    expect(world.updates[0]).toMatchObject({ title: "Shopping", body: "my own words\n\nbuy milk" });
  });

  test("a deleted note ends it without asking Telegram or a model", async () => {
    const world = fakes({ note: null });
    expect(await transcribeLater(world.ports, job, false)).toBe("gone");
    expect(world.downloads).toHaveLength(0);
    expect(world.told).toHaveLength(0);
  });

  test("while AI is unavailable it is tried again, the last try says why there are no more", async () => {
    const world = fakes({ transcribe: failing(new AppError(AiErrors.AI_DISABLED)) });
    await expect(transcribeLater(world.ports, job, false)).rejects.toThrow(AppError);
    expect(world.told).toHaveLength(0);
    expect(await transcribeLater(world.ports, job, true)).toBe("gave_up");
    expect(world.told).toEqual([{ kind: "gave_up", code: "AI_DISABLED" }]);
    expect(world.updates).toHaveLength(0);
  });

  test("a recording the recognition cannot take is not tried again", async () => {
    const world = fakes({ transcribe: failing(new AppError(AiErrors.VOICE_TOO_LONG)) });
    expect(await transcribeLater(world.ports, job, false)).toBe("gave_up");
    expect(world.told).toEqual([{ kind: "gave_up", code: "VOICE_TOO_LONG" }]);
  });
});
