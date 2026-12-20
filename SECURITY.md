# Security

## Reporting a vulnerability

Report it privately: **Security → Report a vulnerability** on the GitHub page of the repository. Please do not open a
public issue. Say what an attacker gains, how to reproduce it and which version or commit you looked at.

Only the latest release (the `latest` images) and the `main` branch (the `edge` images) get fixes.

## What the hub protects, and what it does not

See [account isolation](docs/adr/0074-multi-user-accounts-and-isolation.md), [module isolation](docs/adr/0009-installable-module-packages.md) and the [sandbox proposal](docs/adr/0080-sandbox.md).

- Sign-in is confirmed in Telegram, the second factor is optional. Data of accounts is separated by row level security
  ([ADR-0074](docs/adr/0074-multi-user-accounts-and-isolation.md)).
- Secrets are sealed with AES-256-GCM. Whoever holds both the database and `SECRETS_ENCRYPTION_KEY` can read them, and
  the administrator of the server can technically read everything in the hub.
- Outgoing requests pass an SSRF guard; HTML and SVG artifacts run in a sandboxed frame.

Known limits, not worth a report on their own:

- **No OS sandbox.** Isolated modules, scripts of skills and local MCP servers run as the same OS user as the hub
  ([ADR-0080](docs/adr/0080-sandbox.md)). Only the administrator can install or start them.
- **Prompt injection.** Confirmation levels narrow what a foreign page or letter can make the agent do, they do not rule
  it out. Under "Auto+" the agent asks about nothing ([ADR-0047](docs/adr/0047-confirmation-levels.md)).
