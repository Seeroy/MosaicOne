# Documentation

- [Module SDK](module-sdk.md) — package format, runtime and UI schema
- [Built-in tools](tools.md) — core, Notes, Tasks and Reminders
- [Design guidelines](design/GUIDELINES.md) — visual system and components
- [Brand assets](design/brand/)
- [Development conventions](../AGENTS.md)
- [Security](../SECURITY.md)

## Architecture decisions

| ADR | Decision |
|---|---|
| [0001](adr/0001-nestjs-and-typescript-6.md) | NestJS 12 and TypeScript 6 for the backend |
| [0002](adr/0002-generic-agent-core.md) | Generic agent core, domains in modules |
| [0004](adr/0004-ui-schema-with-render-targets.md) | Declarative UI schema rendered by the core |
| [0005](adr/0005-ai-layer-on-provider-adapters.md) | AI layer built on provider adapters |
| [0007](adr/0007-deploy-docker-compose.md) | Deploy as Docker images with one compose stack |
| [0008](adr/0008-realtime-over-sse.md) | Realtime over SSE instead of Socket.IO |
| [0009](adr/0009-installable-module-packages.md) | Installable module packages with trust tiers |
| [0010](adr/0010-module-data-in-own-postgres-schemas.md) | Module data in separate PostgreSQL schemas |
| [0011](adr/0011-module-react-components.md) | Modules may ship React components for screens and slots |
| [0012](adr/0012-main-conversation-and-chats.md) | One main conversation plus separate chats |
| [0013](adr/0013-calendar-and-tasks-providers.md) | Calendar and tasks as modules with providers (Google, Yandex, CalDAV) |
| [0014](adr/0014-own-web-search-layer.md) | Own web layer: SearXNG, keyless sources, own page reader |
| [0015](adr/0015-scheduled-agent-jobs.md) | Scheduled agent jobs created in natural language |
| [0016](adr/0016-artifacts-library.md) | Central artifacts library |
| [0017](adr/0017-amber-theme.md) | Shared design system and Amber theme |
| [0018](adr/0018-memory-as-markdown-files.md) | Hub memory as a folder of Markdown files |
| [0019](adr/0019-calendar-in-core.md) | Calendar is part of the platform, providers only sync |
| [0020](adr/0020-external-packages.md) | Built-in modules and external packages |
| [0021](adr/0021-anonymous-usage-statistics.md) | Anonymous usage statistics with a full opt-out in OOBE |
| [0022](adr/0022-ai-providers-from-modules.md) | AI providers are contributed by modules |
| [0023](adr/0023-scheduler-in-postgres.md) | PostgreSQL-backed scheduler |
| [0024](adr/0024-telegram-chat-channel.md) | The Telegram bot as a chat channel of the agent |
| [0025](adr/0025-own-queues-view.md) | Built-in queue monitoring |
| [0026](adr/0026-token-rights-by-section.md) | Default-deny API token scopes |
| [0027](adr/0027-module-drafts-in-their-own-table.md) | Separate module drafts |
| [0028](adr/0028-telegram-connection-in-the-interface.md) | The Telegram connection and the Mini App are set in the interface |
| [0029](adr/0029-memory-in-the-artifact-tables.md) | Memory files live in the artifact tables, apart from the library |
| [0030](adr/0030-agent-skills-and-mcp-client.md) | Skills and an MCP client for the agent |
| [0031](adr/0031-telegram-messages-with-buttons-from-api.md) | Telegram messages that carry buttons are sent by the api |
| [0032](adr/0032-web-push-as-the-fallback.md) | Web Push is the fallback of critical notifications |
| [0036](adr/0036-notes-import-preview-and-apply.md) | An import shows what it holds and adds it after one yes |
| [0037](adr/0037-references-to-module-things.md) | Module record references |
| [0039](adr/0039-owner-grants-for-isolated-modules.md) | Artifacts and AI providers of isolated modules need the owner's grant |
| [0040](adr/0040-optional-module-dependencies.md) | Optional module dependencies |
| [0041](adr/0041-themes-of-the-owner.md) | Custom themes |
| [0042](adr/0042-second-factor-is-optional.md) | Optional two-factor authentication |
| [0043](adr/0043-chat-projects.md) | Chat projects |
| [0044](adr/0044-model-calls-of-modules.md) | Model calls of modules and limits of their own |
| [0045](adr/0045-home-board-and-pinned-views.md) | The home screen is a board and any chat view can be pinned to it |
| [0046](adr/0046-modules-written-by-the-agent.md) | Modules written by the agent |
| [0047](adr/0047-confirmation-levels.md) | Confirmation levels of a conversation |
| [0048](adr/0048-fresh-context-in-the-main-conversation.md) | Context segmentation in the main conversation |
| [0049](adr/0049-assembled-widgets.md) | Widgets assembled from read tools and a declared substitution language |
| [0050](adr/0050-ask-the-search.md) | Natural-language search answers |
| [0051](adr/0051-background-tasks-of-the-agent.md) | Background tasks of the agent |
| [0052](adr/0052-the-agent-asks-and-suggests.md) | The agent asks and suggests |
| [0053](adr/0053-artifacts-live-in-s3.md) | Artifacts live in S3, with a bundled RustFS |
| [0054](adr/0054-the-agent-retries-a-failing-model.md) | Retrying failed model requests |
| [0055](adr/0055-html-pages-as-home-widgets.md) | HTML artifacts run as widgets of the main screen, with read-only data the owner allows |
| [0057](adr/0057-media-calls-of-modules.md) | Module media calls and shared limits |
| [0058](adr/0058-popular-providers-in-the-core.md) | Popular providers live in the core, and Ollama may be allowed a private address |
| [0059](adr/0059-anthropic-messages-api.md) | Anthropic and Anthropic-compatible providers speak the Messages API |
| [0060](adr/0060-arranging-the-home-screen.md) | The agent arranges the main screen, and calls of widgets are bounded |
| [0061](adr/0061-project-records-and-telegram-topics.md) | Project knowledge and Telegram topics |
| [0062](adr/0062-agent-extensions-tails.md) | Extension installation, verification and execution |
| [0063](adr/0063-provider-tails.md) | Provider validation, media limits and search access |
| [0064](adr/0064-tails-of-the-agent.md) | Agent confirmations, replies and retry scheduling |
| [0065](adr/0065-last-received-data-in-memory.md) | In-memory offline data |
| [0066](adr/0066-telegram-rich-messages-and-call-titles.md) | Telegram rich messages and tool confirmations |
| [0067](adr/0067-outgoing-http-of-modules.md) | Core-mediated module HTTP requests |
| [0068](adr/0068-package-styles.md) | Scoped package styles |
| [0069](adr/0069-tools-on-demand.md) | Tools on demand |
| [0070](adr/0070-record-links.md) | Links between records |
| [0071](adr/0071-module-vault-chat-attachments-and-series-colours.md) | Module secrets, chat files and category colors |
| [0074](adr/0074-multi-user-accounts-and-isolation.md) | Multi-account isolation |
| [0075](adr/0075-files-in-answers-of-module-tools.md) | Module tool file results |
| [0076](adr/0076-registration-and-sign-in-of-several-accounts.md) | Registration, sign-in and account management |
| [0077](adr/0077-rights-of-an-account.md) | Account permissions |
| [0078](adr/0078-limits-of-an-account.md) | Account limits |
| [0079](adr/0079-shared-data.md) | Shared data between accounts |
| [0080](adr/0080-sandbox.md) | Sandboxing untrusted code (proposed) |
| [0081](adr/0081-deleting-an-account.md) | Export and deletion of an account |
| [0082](adr/0082-links-to-records-in-answers.md) | Links to records in assistant answers |
| [0083](adr/0083-install-confirmation-in-telegram.md) | Package permission review and install approval |
| [0084](adr/0084-saving-drafts-of-modules-in-words.md) | Batch module drafts and natural-language saving |
| [0085](adr/0085-module-catalog-and-update-checks.md) | Module catalog and update checks |
| [0086](adr/0086-api-reference-outside-the-hub.md) | Static API reference |
| [0087](adr/0087-projects-collect-records.md) | Projects collect files and records |
