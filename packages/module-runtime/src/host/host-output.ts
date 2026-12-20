import { z } from "zod";

export type OutputLevel = "info" | "warn" | "error";

export interface OutputRecord {
  level: OutputLevel;
  message: string;
  /** the fields of a line that was JSON already, and `stack` for the lines that followed the first one */
  fields: Record<string, unknown>;
}

const MAX_MESSAGE = 2000;
const MAX_STACK = 4000;
/** A module that prints without end must not fill the journal: past this a window keeps only a count */
const PER_MINUTE = 120;

const Structured = z.looseObject({
  level: z.enum(["info", "warn", "error"]),
  message: z.string(),
});

const structuredOf = (line: string): OutputRecord | null => {
  if (!line.startsWith("{")) return null;
  try {
    const { level, message, ...fields } = Structured.parse(JSON.parse(line));
    // the module cannot name another module as the source of its line
    const { moduleId: _, process: __, ...rest } = fields;
    return { level, message: message.slice(0, MAX_MESSAGE), fields: rest };
  } catch {
    return null;
  }
};

/** a JSON line is its own record, a run of plain lines like a stack trace is one record */
export function recordsOf(lines: readonly string[], level: OutputLevel): OutputRecord[] {
  const records: OutputRecord[] = [];
  let plain: string[] = [];
  const flush = (): void => {
    const [first, ...rest] = plain;
    if (first !== undefined) {
      records.push({
        level,
        message: first.slice(0, MAX_MESSAGE),
        fields: rest.length > 0 ? { stack: rest.join("\n").slice(0, MAX_STACK) } : {},
      });
    }
    plain = [];
  };
  for (const line of lines) {
    if (line.trim() === "") continue;
    const structured = structuredOf(line);
    if (structured) {
      flush();
      records.push(structured);
    } else plain.push(line);
  }
  flush();
  return records;
}

export function limited(
  write: (record: OutputRecord) => void,
  now: () => number = Date.now,
): (record: OutputRecord) => void {
  let since = now();
  let written = 0;
  return (record) => {
    if (now() - since >= 60_000) {
      since = now();
      written = 0;
    }
    written += 1;
    if (written <= PER_MINUTE) write(record);
    else if (written === PER_MINUTE + 1)
      write({
        level: "warn",
        message: "more output of the host is dropped for a minute",
        fields: {},
      });
  };
}

/** What the reader of any byte stream gives, the one of Bun and the one of Node alike */
export interface ChunkReader {
  read(): Promise<{ done: boolean; value?: Uint8Array | undefined }>;
}

/** Reads a pipe of a host to its end: an unread pipe fills up and stops the process that writes into it */
export async function drain(
  reader: ChunkReader,
  level: OutputLevel,
  write: (record: OutputRecord) => void,
  start = "",
): Promise<void> {
  const decoder = new TextDecoder();
  let pending = "";
  const take = (text: string): void => {
    const lines = (pending + text).split("\n");
    pending = lines.pop() ?? "";
    // a line without an end is cut rather than collected for ever
    if (pending.length > MAX_STACK) {
      lines.push(pending);
      pending = "";
    }
    for (const record of recordsOf(lines, level)) write(record);
  };
  take(start);
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done || chunk.value === undefined) break;
    take(decoder.decode(chunk.value, { stream: true }));
  }
  for (const record of recordsOf([pending], level)) write(record);
}
