# Design guidelines

Amber is the default MosaicOne theme (ADR-0017): graphite surfaces, amber accent, rounded cards, subtle shadows and a static aurora background. Dark and light modes share layout and components. Geologica, JetBrains Mono and Phosphor duotone define the UI. Use `@mosaic/ui` and its theme tokens.

Brand assets are in [brand/](brand/). Use the wordmark in setup and web headers; use the mark for icons and setup completion.

## 1. Principles

- Keep layouts compact; prioritize overdue, upcoming and unanswered items. Collapse completed work.
- Put actions next to relevant records, reminders and drafts. Use structured views when they fit the answer.
- Use Undo for reversible changes and confirmation for destructive actions; agent writes follow the confirmation policy.
- Use accent for interaction, status colors for status and module colors for identity. Maintain a consistent style in web, Mini App and Telegram.

## 2. Color

Theme tokens are shared across light, dark and custom themes (ADR-0041). Use variables, including for radii, fonts and shadows. Source: `packages/ui/src/styles/globals.css`.

### 2.1 Neutral colors

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#0a0a0b` (oklch .145 .002 286) | `#f7f6f2` | Page background |
| `--surface` | `rgba(22,22,26,.86)`, solid `#16161a` | `rgba(255,255,255,.86)`, solid `#ffffff` | Cards, panels, messages |
| `--surface-solid` | `#16161a` | `#ffffff` | Popovers, tooltips, dialogs |
| `--surface-warm` | `rgba(36,36,42,.92)`, solid `#222228` | `#efede7` | Hover, nested blocks, input, segments |
| `--border` | `rgba(255,255,255,.09)` | `rgba(28,26,21,.1)` | Borders |
| `--border-strong` | `rgba(255,255,255,.18)` | `rgba(28,26,21,.2)` | Drawers, switches, floating layers |
| `--fg` | `#f4f1ea` (oklch .959 .010 88) | `#1c1a15` | Primary text |
| `--muted` | `#aaa79f` (7.5:1 on surface) | `#5f5b52` (6.8:1) | Secondary text and icons |
| `--meta` | `#78756d` (3.9:1) | `#6f695e` (5.4:1) | Time, group labels, placeholders |
| `--track` | `rgba(255,255,255,.1)` | `rgba(28,26,21,.08)` | Progress, switches, skeletons |

### 2.2 Amber accent

| Token | Dark | Light | Use |
|---|---|---|---|
| `--accent` | `#f5a623` (oklch .784 .159 73) | `#e8960e` | Primary controls, active state, progress, current time, last chart column, focus |
| `--accent-on` | `#1a1100` (9.2:1) | `#1a1100` (7.8:1) | Dark text and icons on accent |
| `--accent-hover` | `#ffb63d` | `#d88a08` | Primary hover |
| `--accent-active` | `#e09412` | `#c47a05` | Pressed |
| `--accent-text` | `#ffc258` | `#9a5800` (5.2:1) | Accent text and icons |
| `--accent-soft` | `rgba(245,166,35,.16)` | `rgba(232,150,14,.14)` | Active item, toggle chip, selected row |

### 2.3 Status colors

| Token | Dark | Light | Use |
|---|---|---|---|
| `--success` (up) | `#3ec873` | `#0b763b` | Done, saved, normal |
| `--warn` (deg) | `#ff8a3d` | `#b43c0b` | Due soon, confirmation, duplicate, 80% budget |
| `--danger` (down) | `#ff6f73` | `#c21f2a` | Overdue, error, exhausted budget |
| `--mnt` | `#58a5e4` | `#2a6ca3` | Snoozed, quiet hours, focus, paused |
| `--tg` | `#32b3e6` | `#0a6d9e` | Telegram source |

Active navigation has `--accent-soft` and a 3 px accent stripe. Accent buttons use dark foreground. Status badges use the matching color on a 15% background. Amber gradients are limited to background, card highlights and the primary button glow. `scripts/theme-contrast.test.ts` checks contrast and Telegram parity.

### 2.4 Module tiles

Use `--tile` only for module icons, dots, chart segments and module highlights. Tile backgrounds use 16% opacity. Additional palette options are defined by the theme and available through `tile.color`.

| Module | Dark | Light |
|---|---|---|
| Core: Chat, Memory, Jobs, Artifacts | `--accent` | `--accent-text` |
| `tasks` | `#4c9deb` (oklch .68 .14 250) | `#1b71bc` |
| `notes` | `#9982f8` (oklch .68 .17 290) | `#7056c9` |
| `reminders` | `#e16fbf` (oklch .70 .17 340) | `#b24393` |
| Calendar (core) | `#61bd67` (oklch .72 .15 145) | `#2c8a36` |

### 2.5 Aurora

```css
.bgfx::before{content:"";position:absolute;inset:-20%;opacity:var(--aurora-opacity);
  background:
    radial-gradient(40% 44% at 22% 8%,  var(--aurora-1), transparent 72%),
    radial-gradient(36% 42% at 88% 14%, var(--aurora-2), transparent 72%),
    radial-gradient(46% 48% at 62% 96%, var(--aurora-3), transparent 72%);}
```

| | Dark | Light |
|---|---|---|
| `--aurora-1` | `#f5a623` | `#f5a623` |
| `--aurora-2` | `#3b4a63` | `#a8b6cc` |
| `--aurora-3` | `#b45309` | `#e9a15b` |
| `--aurora-opacity` | `.22` | `.18` |

Static gradients without blur. Mini App opacity is .14/.12. Telegram HTML widgets have no aurora.

### 2.6 Telegram widget tokens

Use flat hex values instead of OKLCH/color-mix. The renderer keeps these in sync with the theme. Follow Telegram's client theme when provided; otherwise dark. Browser theme-color follows `--bg`.

| Token | Dark | Light |
|---|---|---|
| `bg` | `#0a0a0b` | `#f7f6f2` |
| `surface` | `#16161a` | `#ffffff` |
| `surface-2` | `#222228` | `#efede7` |
| `border` | `rgba(255,255,255,.09)` | `rgba(28,26,21,.1)` |
| `fg` / `muted` / `faint` | `#f4f1ea` / `#aaa79f` / `#78756d` | `#1c1a15` / `#5f5b52` / `#6f695e` |
| `accent` / `accent-on` / `accent-text` | `#f5a623` / `#1a1100` / `#ffc258` | `#e8960e` / `#1a1100` / `#9a5800` |
| `up` / `deg` / `down` / `mnt` / `tg` | `#3ec873` / `#ff8a3d` / `#ff6f73` / `#58a5e4` / `#32b3e6` | `#0b763b` / `#b43c0b` / `#c21f2a` / `#2a6ca3` / `#0a6d9e` |

### 2.7 Category palette

| Token | Dark | Light |
|---|---|---|
| `--series-1` blue | `#4c94ec` | `#4990e8` |
| `--series-2` crimson | `#c24d5d` | `#a73447` |
| `--series-3` teal | `#13b5a3` | `#11a594` |
| `--series-4` purple | `#8e71d6` | `#6b4cae` |
| `--series-5` olive | `#a0a512` | `#656902` |
| `--series-6` pink | `#d974ba` | `#b25196` |
| `--series-7` green | `#33903c` | `#107823` |

Keep series ordering and stable colors per entity. Label categories; group more than seven as Other. Use at most three where any two colors touch. Target 3:1 contrast against card backgrounds; color alone cannot encode meaning. Custom themes can replace all seven values.

## 3. Surfaces and elevation

- `Card`: solid `--surface-solid`, `--elev-card`; warm variant only for the home hero. Lists and table rows have no own shadows.
- `--elev-card`: `inset 0 1px 0 rgba(255,255,255,.07), 0 20px 44px -22px #000`; light: `inset 0 1px 0 rgba(255,255,255,.8), 0 16px 36px -24px rgba(28,26,21,.35)`.
- `--elev-glow`: `0 0 30px -4px rgba(245,166,35,.55)`, primary buttons and budget hero only.
- Floating layers use `--surface-solid` and `--elev-raised`: `0 16px 40px rgba(0,0,0,.5), 0 0 0 1px var(--border-strong)`. Small lifts use `--elev-low`, menus/tooltips `--elev-float`.
- Themes control shadow colors and depths 0–2 (1 default). Sidebar uses 70% background, header 80%; avoid backdrop blur on large surfaces or dialog overlays. Mobile tab bar is solid.
- Pause continuous animations behind dialogs; remove filters/transforms when the entrance ends.

## 4. Typography, icons, spacing and motion

| Element | Value |
|---|---|
| UI | Geologica 300–600 with Cyrillic |
| Data, IDs, timer, shortcuts | JetBrains Mono 400–600, tabular numbers |
| Large KPI | 34–42 px, no wrapping |
| Card / hero radius | 22 / 28 px |
| Controls / small tiles | 14 / 10 px |
| Chips, badges | Pill |
| Sidebar | 248 px (resizable 220–360); collapsed 64 px |
| Header | 52 px |
| Content padding | 24 / 28 / 18 px |
| Card padding | 16–18 px |
| List / sidebar row | 36–38 / 34 px |
| Motion | 150 / 220 / 320 ms, `cubic-bezier(.22,1,.36,1)` |

Use Phosphor duotone, bold for small control glyphs, regular for search, copy, eye and menu. Maximum font weight 600. Establish hierarchy through size and token colors. Avoid Unbounded. Dialog motion is shared in `dialog.tsx`: overlay 280 ms, spring entrance ~500 ms, exit 140 ms, sheets 280 ms, card expansion 200 ms. Respect `prefers-reduced-motion`.

Use three dots (`...`) for ellipses. Short labels and one-sentence messages have no final period. Page transitions are 160 ms with a thin accent progress bar.

## 5. Components

Use `@mosaic/ui` with Animate UI/Base UI primitives. Use `Tabs` or `Segmented` with icons for 2–4 exclusive options; otherwise `SelectField` with value, leading icon and chevron. No native select. Match control heights `h-10`, touch `h-11`; mobile root font 14 px. Use `sm` only for compact rows. `EditorDialog` supports explicit save, Cmd/Ctrl+Enter and discard confirmation; mobile height 94%. `Page` width 1080 px except home/calendar/chat/two-pane screens, title 28 px; `PageSection` title 18 px. Use `SettingRow` for toggles. `Dialog` becomes a swipeable bottom sheet below 640 px, except command palette and Ask Search. Use `confirmDialog`, `promptDialog`, `defineModal`; focus Cancel for destructive actions.

### 5.1 Chat messages

Reading column up to 760 px. User messages right-aligned, `--surface-warm`, 22 px radius with smaller lower-right corner, max 85% width. Assistant messages left-aligned without a bubble. Use Markdown, code blocks, tables and attachment cards. Streaming has a Stop action; show tool progress in compact rows with human-readable labels.

### 5.2 Inline views

Use a normal card within the chat column. Header: 20 px module tile, title and Open link. Compact buttons (26 px), at most one primary action.

### 5.3 Draft cards

Dashed 1 px accent border, Draft label and source. Present fields in two columns, highlight changed fields for 1.5 s. Potential duplicate uses warning badge. Save, Edit and Decline actions with clear state after resolution.

### 5.4 Composer

Anchor at the bottom of the chat column. Include confirmation level (Ask/Auto/Auto+), model selector, attachment controls and send/stop. Show attachment previews and input errors; support multiline input. Keep controls reachable on mobile and above the keyboard.

### 5.5 Memory changes

Small line below response with brain icon (`--accent-text`), 12 px secondary text and links to diff and the memory file.

### 5.6 Plan, question and confirmation

`PlanCard`, `QuestionCard`, `ConfirmCard` follow draft styling. Titles 12 px semibold, regular UI font. Active plan uses a compact floating card and step states. Questions present choices or input and submit. Confirmations show specific effects with a primary confirm and secondary decline. Resolved cards collapse in history.

### 5.7 Usage and context

Below assistant answers, compact mono token and cost counts. Hover shows input, cache, output, reasoning, model and provider currency. Context meter and estimated cost above composer.

### 5.8 Chats

288 px chat list on desktop `lg`; separate screen on mobile and Mini App. New Chat and search at top, pinned main conversation, projects and recent chats. Show active state, overflow actions and empty states.

### 5.9 Artifacts

56 px file card with type icon, title, version, relevant metadata and actions. Open artifact detail beside chat on wide screens, as a dedicated view on phones. HTML uses sandboxed iframe; documents, code, images and tables use their appropriate viewers. Versions, copy/download and close remain accessible.

### 5.10 Job digest

Card with clock icon, title, item count/time. Each item has linked title (13.5/600), two lines of summary, mono source metadata. Feedback and source actions belong to each item.

### 5.11 Module UI

28 px module tile (20 px in metadata). Third-party badge for isolated/unsigned packages with trust explanation. Use common UI, theme tokens, standard nav and settings. The core owns module installation and permission displays.

### 5.12 UI components

- Switch 34×20, track/border when off, accent and dark thumb when on; `role="switch"` and accessible label.
- Segments use warm background, 14 px radius and raised selection. Search fields, lists, menus, badges, meters and empty states use shared controls.
- For charts, use labeled values, accessible table/list and `ChartReadout` for pointer, touch and keyboard. One color/axis where possible; distinguish series with labels. No inaccessible hover-only information.
- Forms use consistent label, hint, validation and control spacing. Use shared dialogs and toasts.

### 5.13 Calendar

Day/3-day/week grid: mono 11.5 px time labels, hour and half-hour lines; hour height 40/52/64 px (mobile 56/72). All-day strip collapses overflow. Current-time accent line, distinct completed and overdue items, color by calendar/module. Support drag/resize with Undo, keyboard-accessible alternatives, and event detail panels. Month view shows compact day markers, list view shows chronological records.

### 5.14 Focus session

Home focus hero: task or no-task label, mono 42 px countdown, progress, pause/resume and end controls. During focus, notifications held by policy are visibly deferred. Restore the current session on reopen.

### 5.15 Daily goals

Home hero shows date, title clamp 26–38 px, daily message, progress and up to five goals. Use semantic highlight colors and visible completion state.

### 5.16 Errors

Use `ErrorNotice` and problem+json `code` translations from `packages/i18n`. `warning-circle`, `--down` (or `--warn`), 14/600 title, 13 px secondary explanation and recovery action. Collapsed Details show code, request ID, time and redacted provider error with Copy and Open Log. Forms use inline errors; avoid duplicate toasts.

### 5.17 First-run setup

Centered max-width 980 px card, min-height 600 from `md`, 260 px step rail, theme toggle. Step icon, state, title, description, progress, Back/Next/Skip/Finish controls. Enter advances outside fields and dialogs. Telemetry opt-in and opt-out choices have equal weight and show example report. Mobile uses single-column layout. Completion shows mark, check, selected values and primary entry action. Reduced motion disables movement.

### 5.18 Sign-in

`/login` passwordless Telegram verification; invitation required for new accounts. Centered wordmark and 440 px card, aurora and decorative mosaic above `md`, theme toggle. Show six-character code, Open Telegram, QR on larger screens, expiry progress and confirmation. Poll every 1.5 seconds, request expires after five minutes, connection error after three consecutive failed polls. Mini App validates `initData` directly and shows invitation consent when needed. Use shared error component and reduced motion.

### 5.19 Chat text size

Apply user-selected text size consistently in chats. Expose choice in chat header and appearance settings; maintain line height and responsive wrapping.

### 5.20 Stale data

One warning strip under header or above Mini App/Ask Search content: offline message, timestamp of cached data and Check action. Indicate missing sections. On reconnect show refresh status, then remove strip after successful refresh. Avoid duplicating offline errors over retained data.

### 5.21 Tour

`Spotlight` uses Base UI dialog with 55% dim overlay and 2 px accent outline offset 6 px. Card 360 px wide, solid surface, icon, step count, progress and Back/Next/Skip. Place beside target or at free mobile edge, honoring safe area. Track target changes and fall back to nav/center if absent. 300 ms motion; trap focus, announce text politely and close with Escape.

### 5.22 Mutation feedback

Each user mutation shows one outcome. Default shared feedback (`shared/api/mutation-feedback.ts`) gives success toast and localized error. Use `success` for specific wording, `QUIET_SUCCESS` for visible state changes, `INLINE_ERROR` for form errors and `OWN_FEEDBACK` when an existing UI handles success/error. Autosave shows Saving/Saved by header and restores failed fields. Module actions/drafts have built-in feedback; own API calls use `useToast().fail(error)` and `show`.

### 5.23 Package installation

File selection (multiple) and whole-screen drop zone. One scrollable dialog with a card per package showing name/version/file, installation type, signature/trust and full permissions; highlight new and elevated rights. Block unavailable dependencies or incompatible versions with reason/action. Show progress and errors in the same card, step-up code when required and Stop while running; close on uncomplicated success.

### 5.24 Related records

`RelatedRecords` below a saved record form, separated by border. Show linked type/icon, title, subtitle, link/unlink actions, search and missing/unavailable states. Confirm navigation away from unsaved edits.

### 5.25 Progress pill

`ProgressPill` at least 64 px tall, pill radius, 48 px circular logo or initial, 2 px outline, 15/600 title, subtitle, amount and accessible progress label.

### 5.26 Photo hero

`PhotoHero` min height 240 px (288 from `sm`), radius 28. Cover photo, bottom-aligned `--on-photo` text and adaptive `--scrim` from 88% at edge to 64% under text and transparent above. Keep text readable and actions accessible.

### 5.27 Number plate

`NumberPlate`: `--plate` background, `--plate-ink` text and border in both themes, radius 8, mono uppercase, separate region/country area. Sizes 14 and 20 px.

### 5.28 Date ranges and swipe rows

`DateRangeField` uses From/To inputs; either can be empty, end cannot precede start. `SwipeRow` provides touch gestures and equivalent overflow menu actions. Destructive action follows confirmation policy.

### 5.29 Compact forms and list cards

Use `FormSheet`, `FieldGroup`, `BigField`, `FieldPair`, `SwitchLine`, `ChipRail`, `NoteBox`, `ListCard`, `ListRow` and `IconTile`. Keep fields in groups, align shared heights, expose validation and primary action. List card owns separators and elevation. See component props in `@mosaic/ui`.

## 6. Shell and navigation

### 6.1 Sidebar

Desktop sidebar with wordmark, primary sections, installed modules, collapsed/expanded subsections and footer controls. Active entry uses accent-soft and stripe. Module badges and counters follow attention state. Persist collapsed state and width.

### 6.2 Header

52 px bar, title and page actions; command search and account/notification controls. Use compact status from modules where permitted.

### 6.3 Chat panel

Provide a separate assistant panel on wide screens where appropriate, keeping full chat on small screens. Preserve conversation state.

### 6.4 Shortcuts

Show available shortcuts in command palette and relevant controls. Cmd/Ctrl+K opens search; Escape closes the active overlay; Cmd/Ctrl+Enter submits editor forms. Do not trigger navigation shortcuts while typing.

## 7. Screens and home

Core screens share navigation and layout: Home, conversations/projects, Calendar, Artifacts, Memory, Jobs, notifications, settings and account/admin diagnostics. Bundled modules provide Notes, Tasks and Reminders. Settings use standard sections, permission-gated actions and shared errors.

### 7.1 Home board

Responsive desktop/mobile layouts with reorderable/resizable widgets, catalog and edit mode. Owner can add, remove, pin chat views or build custom widgets. Preserve each layout independently. Use hero, metrics and cards; display HTML widget permission review on Home before enabling data.

## 8. Light theme

Same layout, density and token roles as dark. Dark foreground on amber, adjusted secondary/status text for contrast. No separate component variants.

## 9. Mobile and Mini App

### 9.1 Header and tab bar

Use mobile header, solid bottom tab bar, accessible touch targets and safe-area spacing. More opens remaining sections. Avoid duplicate navigation and desktop sidebar. Content should remain usable with keyboard open.

The Mini App opens at the chat unless another start section is chosen in Appearance; later presses on the chat tab still open the chat. A route that takes time shows a skeleton at once, so the previous screen never looks frozen or takes a second tap.

A plan can be dismissed once its run is over. Plans with no run and cards with no answer for 24 hours are dropped; background tasks and nightly memory cards keep their own windows.

### 9.2 Mini App

Use Telegram `colorScheme`, safe areas, BackButton and MainButton where appropriate. Avoid conflicting navigation controls. Keep the same module views and theme tokens; reduce background opacity. No separate sign-in screen when `initData` is valid.

## 10. Telegram

### 10.1 HTML widgets

Use renderer templates, flat colors and compact cards. Limit template to 4 KB after zlib and data to 1024 bytes. Provide More/Open action when truncated. No aurora or network calls.

### 10.2 Rich messages

Use rich message formatting for Markdown, headings, lists, tables and buttons. Fall back to regular Telegram messages if unsupported. Escape user text and avoid leaking technical IDs or raw tool JSON. Keep human-readable tool titles and short actions.

### 10.3 Service messages

Use consistent status emoji for reminders, confirmation, completion, errors and source; pair with text and keep ordinary assistant responses free of decorative status symbols.

## 11. Accessibility

WCAG AA for primary and secondary text on surfaces. Status always has a label or shape. Keyboard access throughout, visible focus (`--accent`, light theme `--chart`). `--meta` only for timestamps, group labels, placeholders and counters; use `--muted` for explanatory text. Announce completed streamed answers with `aria-live="polite"`, rather than each token. Respect reduced motion.

## 12. Implementation

`packages/ui` uses shadcn/Base UI and theme tokens from `globals.css`. Use existing UI components first, then shadcn, Animate UI (Base UI) and Cult UI. Install registry components in `packages/ui` with `bunx shadcn add`; map colors, radius, icons and motion to theme. Reserve decorative effects for onboarding, completion and empty states.

| Guideline | shadcn | Notes |
|---|---|---|
| `--bg` | `--background` | |
| `--fg` | `--foreground`, `--card-foreground`, `--popover-foreground` | |
| `--surface` | `--card` | with `backdrop-filter` |
| `--surface-solid` | `--popover` | |
| `--surface-2` | `--secondary`, `--muted`, `--accent` | `--accent` in shadcn: hover background |
| `--muted` | `--muted-foreground` | |
| `--faint` | `--faint` | custom |
| `--border` | `--border`, `--input` | |
| `--accent` (amber) | `--primary`, `--ring`, `--sidebar-primary` | use `primary` in components |
| `--accent-soft` | `--sidebar-accent` | active background |
| `--elev-card`, `--card-img`, `--elev-glow` | custom | cards and primary button |
| `--border-strong`, `--track` | custom | |
| `--accent-text` | `--primary-text` | custom |
| `--accent-on` (dark) | `--primary-foreground` | dark text on amber |
| `--down` | `--destructive` | plus custom `--down` |
| `--up`, `--deg`, `--mnt`, `--tg` | custom | |
| `--aurora-1..3`, `--aurora-opacity` | custom | aurora only |
| `--tile` | custom, on module element | palette `--tile-<name>` in theme |
| `--series-1..7` | `--color-series-1..7` | categories, §2.7 |
| `--on-photo`, `--scrim`, `--plate`, `--plate-ink` | custom | same in both modes, §5.26–5.27 |
| radius 22 / 14 / 10 | `--radius`, `--radius-md`, `--radius-sm` | hero and islands — `--radius` + 6 |

Use `next/font/google` for fonts, Phosphor `IconContext` duotone and one aurora component in layout. UI schema renderer lives in `packages/ui/src/schema/`.
