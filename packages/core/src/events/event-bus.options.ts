export const EVENT_BUS_OPTIONS = Symbol("EVENT_BUS_OPTIONS");

export interface EventBusOptions {
  databaseUrl: string;
  redisUrl: string;
  /** fallback poll when a NOTIFY is missed, e.g. while the listener reconnects */
  pollIntervalMs?: number;
}
