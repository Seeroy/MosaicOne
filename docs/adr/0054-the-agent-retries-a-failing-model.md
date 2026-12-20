# ADR-0054: Retrying failed model requests

Status: accepted (2026-12-04)

## Context

Transient provider errors end a run. Manual retry starts a new run and may repeat writes. SDK retries are
invisible to the owner and cannot be stopped through the UI.

## Decision

- The agent loop sends **the failed model request** again, never the run: tool calls that already ran stay as they are.
  Text streamed by the failed attempt is taken back first.
- Only passing failures qualify: no answer at all, a broken stream, a timeout, HTTP 408, 429 and 5xx, an unresolved
  domain, the hub's own provider limiter. Keys, money (including a 429 that means `insufficient_quota`), spending
  limits, rejected requests, unknown models, refused addresses and configuration are never retried.
- The spare models of the role are asked first. The wait starts when the whole chain has failed, and the error of its
  first model decides, since that is the one the owner is shown.
- Five seconds, at most three retries per model request. A longer `Retry-After` is honoured up to 60 seconds; a longer
  one ends the run at once. These requests switch the retry of the SDK off, so the two never multiply.
- The wait is part of the run in `worker`, so it goes on with every client closed, and the stop signal ends it at once.
  Events `model.retry` (attempt, maximum, error code, moment of the next attempt) and `model.resumed` tell the clients;
  they replay from the buffer of the run (ADR-0008), and the message list names the run that is still going so a
  reloaded chat follows it again.
- Everything that runs through the executor gets this: answers, agent jobs and background tasks. A question to the
  search does not (nobody would see the wait and it has its own 90 second deadline), nor do side calls such as titles,
  summaries, media and the model calls of modules; they keep the single retry of the SDK.

## Consequences

A run may take up to a few minutes longer before it fails and holds one of the worker's run slots meanwhile. The wait
lives in memory: a worker restart during it ends the run as a restart does at any other moment. The delay is set by
`AI_RETRY_DELAY_MS` of the worker, which only tests are expected to change.
