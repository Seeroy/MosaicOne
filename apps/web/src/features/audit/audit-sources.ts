export const SOURCES = [
  "web",
  "miniapp",
  "telegram",
  "agent",
  "automation",
  "module",
  "mcp",
  "api",
  "system",
] as const;

export type AuditSourceKey = (typeof SOURCES)[number];

export const isSource = (value: string): value is AuditSourceKey =>
  SOURCES.some((source) => source === value);
