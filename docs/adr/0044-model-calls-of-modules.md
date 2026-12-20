# ADR-0044: Model calls of modules and limits of their own

Date: 2026-12-04. Status: accepted.

## Context

The manifest declares `permissions.ai { roles, dailyTokens }`, but modules cannot call models yet. Spending
limits cover only the hub and jobs.

## Decision

- `ctx.ai.complete` runs in the core for every module. An isolated host reaches it over RPC and never sees a key. The
  role must be listed in the manifest.
- A call is accounted in `ai_usage` with the source `module:<slug>`, or `module:<slug>:<automation>` when it is made
  inside an automation. The runtime knows which automation is running, the module cannot claim another one. No new
  column is needed and the existing breakdown by source keeps working.
- `dailyTokens` is checked before the request against the estimate of the input and the tokens of calls in flight in
  the same process. No output cap is sent to providers, so the last answer of a day may overshoot.
- Limits of a module and of an automation are rows of `spending_limit` in roubles, with the budget period of the hub.
  The core brief line is the automation `core:brief`.
- A used up limit of the hub refuses calls of modules. The chat and the bot ask before every new request; the
  continuation of an answer that already started is not asked about.

## Consequences

A module cannot spend past a hub limit even inside a tool the owner asked for in a confirmed chat request. Calls made
by the api and by the worker reserve tokens separately. A module that is removed leaves its limit rows behind.
