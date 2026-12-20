# ADR-0041: Custom themes

- Status: accepted
- Date: 2026-12-03

## Context

ADR-0017 defines Amber as the only theme. Owners need custom themes without rebuilding, packaged themes,
agent-created themes and locally served Google Fonts.

## Decision

- A theme is data: the colour tokens of a dark and a light look, three corner radii, the depth of shadows and the
  strength of the aurora (`packages/core/src/theme`). Amber stays built in, is on by default and cannot be changed or removed.
- Themes live in the core database. The api turns the active one into a stylesheet; the web asks for it while it
  renders the signed-in layout and sends it with the page, so the web and the Mini App wear it without a rebuild.
- Values are checked to be hex colours and bounded numbers, which is what makes them safe to write into CSS.
- Shadows keep the geometry of Amber. A theme sets their colour in each look (its alpha is the density of a card
  shadow) and two depths from 0 (flat) to 2: cards and floating layers. Every shadow utility of the web reads these
  tokens.
- Pairs of text and background below WCAG AA (4.5:1) are reported on the theme; the owner decides.
- A theme may name a Google Fonts family with Cyrillic for the interface and for code. The api downloads the files
  once from fonts.googleapis.com and fonts.gstatic.com, keeps them in the artifact storage and serves them itself;
  the owner's browser never asks Google. The font library sits in `@mosaic/artifacts`, so the worker can fetch a
  family for the agent before a theme names it.
- The agent has `themes_list`, `themes_fonts`, `themes_create`, `themes_update` and `themes_apply`: changes run at
  once with Undo, colours that fail contrast are corrected, a font without Cyrillic is refused.
- A package may bring themes in its manifest (`themes`). They are listed apart in the gallery and are worn only after
  the owner adds one to their own, which copies it.
- Sandboxed HTML artifacts get the current colours, the card radius and the card shadow as `--mosaic-*` variables,
  written after the content policy.
  Telegram widgets are drawn with the colours of the active theme; they are flat and take no shadows.
- Module tile colours are not part of a theme yet.

This supersedes the "only one theme" part of ADR-0017.

## Alternatives

- Tokens applied by a script in the browser: flashes Amber first and needs the CSS builder in the web too.
- Several built-in themes from the mockups: added only when the owner asks for them.

## Not done yet

Module tile colours in a theme.
