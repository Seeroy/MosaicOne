# ADR-0017: Shared design system and Amber theme

Status: accepted (2026-12-02). Custom themes are described in [ADR-0041](0041-themes-of-the-owner.md).

## Context

The web, Mini App and Telegram widgets need a shared visual system with a distinct identity and light/dark variants.

## Decision

- Use `packages/ui` with shadcn/Base UI, Tailwind 4, OKLCH tokens, Geologica, JetBrains Mono and Phosphor duotone.
- Amber is the default theme: graphite surfaces, amber accent with dark foreground, warm aurora, distinct orange warning color and module tile colors. The design guide defines exact tokens and contrast requirements.
- Cards have 22 px radius, controls 14, small controls 10 and hero cards 28. Subtle inner highlight and soft elevation apply to cards; primary button and budget hero alone have glow. Rows stay flat.
- Light and dark share layout; system theme is the default, with account override and Telegram client scheme in Mini App.
- Derive Telegram hex tokens from the shared theme. Home uses a dashboard with day goals, focus, budget and configurable widgets (ADR-0045).

## Consequences

[Design guidelines](../design/GUIDELINES.md) and `packages/ui` change together. Components use shared tokens so custom themes and both variants remain consistent.
