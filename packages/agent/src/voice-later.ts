import { AiErrors } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import { MediaErrors } from "@mosaic/media";
import { z } from "zod";

// the job carries only the Telegram file id, never audio

export const VOICE_QUEUE_NAME = "voice.transcribe";

export const VoiceLaterJobSchema = z.object({
  userId: z.uuid(),
  noteId: z.string(),
  telegramFileId: z.string(),
  /** the note as it was made: what is still untouched in it gets replaced */
  pendingTitle: z.string(),
  pendingText: z.string(),
  doneTitle: z.string(),
  /** what stays under the transcript: the way back to the recording */
  keptText: z.string(),
});
export type VoiceLaterJob = z.output<typeof VoiceLaterJobSchema>;

const HOUR_MS = 60 * 60 * 1000;

export const VOICE_LATER_OPTIONS = {
  // "Undo" of the note lasts ten minutes and finds it by its text, so the first try waits for that to pass
  delay: 11 * 60 * 1000,
  attempts: 7 * 24,
  backoff: { type: "fixed", delay: HOUR_MS },
  removeOnComplete: true,
  removeOnFail: 100,
};

const NOTE_BODY_CHARS = 50_000;

/** Waiting changes nothing about these: the recording itself is the trouble */
const HOPELESS: ReadonlySet<string> = new Set<string>([
  AiErrors.VOICE_TOO_LONG,
  AiErrors.VOICE_FORMAT_UNSUPPORTED,
  MediaErrors.ATTACHMENT_TOO_LARGE,
  MediaErrors.ATTACHMENT_UNREADABLE,
]);

interface PendingNote {
  title: string;
  body: string;
}

export interface VoiceLaterPorts {
  /** null when the owner has deleted the note; throws while notes cannot be asked */
  findNote(job: VoiceLaterJob): Promise<PendingNote | null>;
  download(telegramFileId: string): Promise<Uint8Array>;
  transcribe(audio: Uint8Array): Promise<string>;
  updateNote(id: string, note: PendingNote): Promise<void>;
  tell(result: { kind: "done"; text: string } | { kind: "gave_up"; code: string }): Promise<void>;
}

/** The note with the transcript in it; words the owner has changed meanwhile stay as they are */
export function transcribedNote(
  note: PendingNote,
  job: VoiceLaterJob,
  transcript: string,
): PendingNote {
  const body = note.body.includes(job.pendingText)
    ? note.body.replace(job.pendingText, () => `${transcript}\n\n${job.keptText}`)
    : `${note.body}\n\n${transcript}`;
  return {
    title: note.title === job.pendingTitle ? job.doneTitle : note.title,
    body: body.slice(0, NOTE_BODY_CHARS),
  };
}

/** One try; it throws to be tried again, and the last one tells the owner why there will be no more */
export async function transcribeLater(
  ports: VoiceLaterPorts,
  job: VoiceLaterJob,
  lastAttempt: boolean,
): Promise<"done" | "gone" | "gave_up"> {
  if ((await ports.findNote(job)) === null) return "gone";
  let transcript: string;
  try {
    transcript = await ports.transcribe(await ports.download(job.telegramFileId));
    if (transcript === "") throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE);
  } catch (error: unknown) {
    const code = error instanceof AppError ? error.code : null;
    if (!lastAttempt && (code === null || !HOPELESS.has(code))) throw error;
    await ports.tell({ kind: "gave_up", code: code ?? "TELEGRAM_FILE_UNAVAILABLE" });
    return "gave_up";
  }
  // read again: the model took its time and the owner may have written in the note
  const note = await ports.findNote(job);
  if (note === null) return "gone";
  await ports.updateNote(job.noteId, transcribedNote(note, job, transcript));
  await ports.tell({ kind: "done", text: transcript });
  return "done";
}
