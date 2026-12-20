/** A value the core can store and carry over RPC unchanged */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

export interface JsonObject {
  [key: string]: JsonValue;
}

export type ProcessName = "api" | "worker" | "host";

/** Whose data a call works with; the core fills it, nothing in a payload can change it */
export interface OwnerContext {
  userId: string;
  locale: string;
  timeZone: string;
}

export interface Logger {
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
}
