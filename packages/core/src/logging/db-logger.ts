import type { LoggerService, LogLevel } from "@nestjs/common";
import pino, { type DestinationStream, type Level, type Logger as Pino } from "pino";
import { RequestContext } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { redact } from "./redact.ts";
import { scrubForeignContent } from "./scrub.ts";

const MAX_MESSAGE = 2000;
const MAX_STACK = 4000;

// the levels of Nest in the words of pino
const LEVELS = {
  verbose: "trace",
  debug: "debug",
  log: "info",
  warn: "warn",
  error: "error",
  fatal: "fatal",
} as const satisfies Record<LogLevel, Level>;

const DEFAULT_LEVELS: readonly LogLevel[] = ["log", "warn", "error", "fatal"];

export interface DbLoggerOptions {
  logLevels?: LogLevel[];
  /** stdout by default; tests read the lines back */
  destination?: DestinationStream;
}

const textOf = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Redacts every string inside the extra fields of a record; a value that cannot be serialised is dropped */
const cleanFields = (fields: Record<string, unknown>): Record<string, unknown> => {
  try {
    const parsed: unknown = JSON.parse(
      JSON.stringify(fields, (_key, value: unknown) =>
        typeof value === "string" ? redact(value) : value,
      ),
    );
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const split = (value: unknown): { message: string; fields: Record<string, unknown> } => {
  if (isRecord(value) && !(value instanceof Error) && typeof value["message"] === "string") {
    const { message, ...fields } = value;
    return { message: textOf(message), fields };
  }
  return { message: textOf(value), fields: {} };
};

/** warnings and errors also go to `app_log`, best effort; keys are redacted first (spec 11.4) */
export class DbLogger implements LoggerService {
  private prisma: Database | null = null;
  private readonly out: Pino;
  private enabled: ReadonlySet<LogLevel>;

  constructor(
    private readonly processName: "api" | "worker" | "module-host",
    options: DbLoggerOptions = {},
  ) {
    this.enabled = new Set(options.logLevels ?? DEFAULT_LEVELS);
    const settings = {
      level: "trace",
      base: { process: processName },
      messageKey: "message",
      timestamp: pino.stdTimeFunctions.isoTime,
      formatters: { level: (label: string) => ({ level: label }) },
    };
    this.out = options.destination ? pino(settings, options.destination) : pino(settings);
  }

  /** The database client exists only after the application is built, so the logger is handed it later */
  attach(prisma: Database): void {
    this.prisma = prisma;
  }

  setLogLevels(levels: LogLevel[]): void {
    this.enabled = new Set(levels);
  }

  log(message: unknown, ...params: unknown[]): void {
    this.write("log", message, params);
  }

  warn(message: unknown, ...params: unknown[]): void {
    this.write("warn", message, params);
  }

  error(message: unknown, ...params: unknown[]): void {
    this.write("error", message, params);
  }

  debug(message: unknown, ...params: unknown[]): void {
    this.write("debug", message, params);
  }

  verbose(message: unknown, ...params: unknown[]): void {
    this.write("verbose", message, params);
  }

  fatal(message: unknown, ...params: unknown[]): void {
    this.write("fatal", message, params);
  }

  private write(level: LogLevel, value: unknown, params: unknown[]): void {
    // Nest appends the name of the logger as the last argument, and a stack comes before it
    const last = params.at(-1);
    const context = typeof last === "string" && params.length > 0 ? last : undefined;
    const first = params[0];
    const stack =
      level === "error" && typeof first === "string" && params.length > 1 ? first : undefined;
    const moduleId = context?.startsWith("mod:") ? context.slice(4) : undefined;
    const { message, fields } = split(value);
    const text = redact(message).slice(0, MAX_MESSAGE);
    const trace = stack ? redact(stack).slice(0, MAX_STACK) : undefined;
    const requestId = RequestContext.requestId();
    const runId = RequestContext.runId();
    // whose work it was, so the journal never shows one person's words to another
    const store = RequestContext.current();
    const userId = store?.userId ?? store?.onBehalfOf;
    const record = {
      ...cleanFields(fields),
      ...(context && { context }),
      ...(moduleId && { moduleId }),
      ...(requestId && { requestId }),
      ...(runId && { runId }),
      ...(trace && { stack: trace }),
    };
    if (this.enabled.has(level)) this.out[LEVELS[level]](record, text);

    if (level !== "warn" && level !== "error" && level !== "fatal") return;
    // a line of nobody's is shown to the administrator, so what an account stored must not get into it
    const stored = (line: string): string => (userId ? line : scrubForeignContent(line));
    void this.prisma?.appLog
      .create({
        data: {
          level: level === "warn" ? "warn" : "error",
          process: this.processName,
          context: context ?? null,
          moduleId: moduleId ?? null,
          requestId: requestId ?? null,
          runId: runId ?? null,
          userId: userId ?? null,
          message: stored(text),
          stack: trace ? stored(trace) : null,
        },
      })
      .catch(() => undefined);
  }
}

/** returns how many entries were deleted */
export async function purgeLogs(
  prisma: Database,
  retentionDays: number,
  now: Date = new Date(),
): Promise<number> {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const result = await prisma.appLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return result.count;
}
