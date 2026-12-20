# ADR-0008: Realtime over SSE instead of Socket.IO

Status: accepted (2026-12-02)

## Context

Web clients need streamed answers and cache invalidation. REST handles actions. The traffic is one-way for a
single user, so Socket.IO rooms are unnecessary.

## Decision

- Agent runs execute in `worker` and publish chunks to Redis pub/sub `run:<runId>`.
- `api` exposes `GET /api/v1/runs/:id/stream` and `GET /api/v1/events/stream` as Server-Sent Events, authenticated by
  the session cookie or Mini App `initData`.
- The `realtime` subscriber publishes event ids and types without payload; the client invalidates React Query keys.
- A dropped stream resumes with `Last-Event-ID` from a short Redis stream buffer.

## Consequences

- No Socket.IO server or client, no sticky sessions.
- If bidirectional features appear (collaborative editing), revisit with a new ADR.
