"use client";

import { useEffect, useRef } from "react";
import { type AgentEventView, AgentEventSchema, EVENT_TYPES } from "./events.ts";

/** EventSource resumes with Last-Event-ID and the server replays missed events (ADR-0008) */
export function useRunStream(runId: string | null, onEvent: (event: AgentEventView) => void): void {
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    if (runId === null) return;
    const source = new EventSource(`/api/runs/${runId}/stream`);
    const listener = (message: MessageEvent<string>): void => {
      let data: unknown;
      try {
        data = JSON.parse(message.data);
      } catch {
        return;
      }
      const parsed = AgentEventSchema.safeParse(data);
      if (!parsed.success) return;
      handler.current(parsed.data);
      // close here so the browser does not reconnect after this event
      if (parsed.data.type === "run.finished") source.close();
    };
    for (const type of EVENT_TYPES) source.addEventListener(type, listener);
    return () => source.close();
  }, [runId]);
}
