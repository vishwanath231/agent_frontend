# Design system notes

The console follows the reference design in `ui-design-export/` (layouts, tokens and component recipes; the reference
logos are not used, and the console keeps its own `BrandMark`). Key ideas: a cool grey canvas with white panels lifted by
a soft shadow instead of borders, a brand-blue sidebar, one interaction blue, an orange accent used only for decoration,
and status colour used only to carry meaning. Desktop, tablet and phone layouts are supported, and the UI meets WCAG 2.1 AA.

## Tokens (`src/styles/tokens.css`, mapped in `src/styles/globals.css`)

Feature code uses semantic Tailwind classes only (`bg-card`, `text-muted-foreground`, `bg-tone-positive` …), never hex
values. `html { font-size: 80% }`, so `1rem` = 12.8 px. Write sizes in rem (or Tailwind steps), not px, so they scale
with the root.

| Group | Tokens | Notes |
|---|---|---|
| Surfaces | `background` #eef1f5 (canvas), `card`/`surface` #fff, `surface-sunken`/`muted` #f0f5fa | `--border` is transparent: panels separate by `shadow-panel` (overlays `shadow-float`) |
| Lines | `hairline` #e9ecf1, `input` #c3c5d0 | The only visible rules: table rows, dividers, and form control borders |
| Text | `foreground` #1c252d, `muted-foreground` #526175, `subtle-foreground` #59687c | Subtle is the reference #64748b darkened just enough for AA on the canvas and sunken surfaces |
| Brand | `primary` #243bb2, `primary-soft`, `accent`, `jlk-sky` | Primary actions, links, focus, selected rows (`bg-accent` + 2 px inset primary rule) |
| Highlight | `highlight` #ee7d2b | Decorative only: the page-title bar and the avatar (dark ink initials for contrast) |
| Tab | `tab` / `tab-ink` #243bb2 (dark: #5b76e8 / #8ea2f0), `tab-soft`, `tab-rule` | Tab-style UI only, in the brand blue: the current tab's underline (`tab`), label (`tab-ink`) and tint (`tab-soft`); `tab-rule` is the strip's baseline. Separate tokens so tabs can be recoloured alone |
| Status | `tone-positive/negative/caution/info/ai` (+ `-foreground`, `-solid`) | Always paired with an icon or text. Older names (`success`, `danger-subtle` …) are aliases of these |
| Simulated | `simulated`, `simulated-subtle` (violet) | Reserved for "Simulated" badges and mock mode |
| Charts | `chart-1 … chart-6` | Grid lines `hairline`; ticks 10 px IBM Plex Mono in `subtle-foreground` |
| Sidebar | `sidebar-*` | Brand blue with the dot-wave backdrop (`public/dot-abstract.png`); not user-configurable |

**Themes:** light (default) and dark (`html.dark`). Switch from the user menu or press `D`. The choice is stored in
`localStorage app-theme` and applied in `main.tsx` before the first render (the CSP forbids inline scripts).

**Type:** Inter for UI text, IBM Plex Mono for identifiers and chart ticks. Page title `text-xl sm:text-2xl` semibold
under a 32 × 4 px orange bar; panel title `text-sm` semibold; table text 0.8125rem; support text `text-xs`; tabular
figures for money and quantities (`tabular`).

**Motion:** `ease-jarvis` timing; pages fade up on navigation (`animate-fade-up`); sidebar width animates over 500 ms;
everything respects `prefers-reduced-motion`.

## Layout

- **Shell** (`app-layout.tsx`): sidebar + a content column where `<main id="main">` scrolls under a floating 56 px top
  bar (`--shell-top`). The bar is always white and gains a soft shadow once the page scrolls. There is a skip link.
- **Sidebar** (`app-sidebar.tsx`): `w-64` with collapsible uppercase groups, or a `w-16` icon rail with tooltips (from
  the menu button, or automatically below 1024 px). Below 768 px it becomes a left sheet. The `Primary` nav landmark
  holds the links and the pinned Settings item; the brand link sits above it.
- **Top bar** (`app-topbar.tsx`), left to right:
  - menu button and breadcrumbs, which drop earlier crumbs and truncate on narrow screens;
  - Ctrl/Cmd+K search: a wide bar centred in the top bar from 1024 px (22rem, 30rem from 1280 px), an icon below that;
  - notifications;
  - full screen;
  - account menu (orange avatar; identity header, preferences, theme, sign out).
- **Pages** (`Page`): `max-w-[1440px]`, padding `px-4 sm:px-6 lg:px-8`; `PageHeader` then content.
- **Panels** (`Panel`): white, `rounded-lg`, `shadow-panel`, header with a faint primary gradient.
- **Tables:** sunken header, hairline rows, one-line cells, horizontal scroll inside the panel. Every tab strip (`TabsList`, and `ViewTabs`, which reuses `tabsListVariants`/`tabsTriggerClass`) is one style: tabs on a thin `tab-rule` baseline; the current one has a `tab-soft` tint, a `tab-ink` label and a 3 px `tab` underline. Strips scroll sideways rather than wrap. Segmented controls (`ToggleGroupLite`) sit on `bg-muted`; the selected segment is a white chip with a `tab-ink` label and a faint `tab` ring.
- **Detail pages:** two columns (`xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`).
  - Each column is `grid min-w-0 grid-cols-1` so wide tables scroll inside their panel instead of pushing into the
    next column.
  - Panels (`Panel`) are `min-w-0`.
- **Approval decision bar:** sticky at the bottom of the package column, a floating card (`shadow-float`).

## Domain components (`src/components/shared`)

| Component | Rule it carries |
|---|---|
| `UntrustedText` | External content as text inside a focusable `<pre>`, with a "shown as text" label and optional evidence highlights |
| `ConfidenceIndicator` | Amber with a warning icon below 0.7; "Unknown" when missing |
| `EvidencePanel`, `DataGaps`, `InlineWarning` | Evidence, gaps and conflicts are always visible, never collapsed away |
| `SimulatedBadge` | Shown wherever `data_mode` is `simulated` |
| `HashDisplay` | Artifact hash in short form (first and last characters); the full value shows in a tooltip on hover or keyboard focus |
| `StatusBadge` | One mapping from API status to tone and label for every entity |
| `PdfPreview` | Fetches the PDF same-origin and shows it from a `blob:` URL (the API forbids framing) |
| `ReasonDialog`, `ConfirmDialog` | Consequential actions confirm explicitly; reasons are required where the API or audit needs them |

## Page help ("About this page")

Every sidebar page explains itself on demand. `PageHeader` looks up the current path in `src/constants/page-help.ts`
and, on a sidebar page, puts a highlighted chip in the header's top-right corner: `Info` icon + "About this page",
`primary-soft` fill, faint primary border, primary icon. From 640 px it comes after the page's actions, at their height.
Below 640 px it is icon-only, with a tooltip, on the title line. Detail pages show nothing. The panel never opens on its own.

| Part | Role |
|---|---|
| `PAGE_HELP` (`src/constants/page-help.ts`) | One typed entry per sidebar path: title (the page's own heading), purpose, 3–4 capabilities, 3–5 workflow steps, optional next step. Icon and link targets come from `NAV` |
| `PageHelpTrigger` | The highlighted button and the `Sheet` it controls |
| `PageHelpPanel` | Right sheet, 31rem (≈400 px), on desktop; bottom sheet (max 85 dvh) on phones. Dim backdrop without blur. Header: sidebar icon, "About this page", title |
| `PageHelpContent` | Purpose (the dialog's description), What you can do, How it works, Next step (sunken box; its link only for users who can open the target) |
| `PageHelpWorkflow` | Numbered vertical flow. Tags: **Automated** (info), **You** (neutral), **Approval** (caution) |

Writing rules (checked in `page-help.test.ts`): plain business language, at most about 100 words, no agent, approval or
workflow codes, only what the page does today. A new sidebar item needs an entry, or the test fails.

## Formatting (display only)

- **Money:** `formatInr` ("₹3,11,520.00", Indian grouping). Unit prices keep up to 4 dp. Missing values show "—", never 0.
- **Scores:** the API's decimal strings are shown exactly as returned ("80.00").
- **Dates:** "07-Dec-2026" and "07-Dec-2026 09:12 IST". Instants are converted from UTC to Asia/Kolkata; business dates
  are IST calendar dates.

## Accessibility

- **Testing:** axe (WCAG 2.1 A/AA) runs on every screen in `e2e/a11y.spec.ts`.
- **Interaction:** everything is reachable by keyboard, with visible focus rings.
- **Semantics:**
  - Radix provides the dialog, menu and tab semantics.
  - Filter groups are `radiogroup`s.
  - Data tables have captions and sortable headers.
  - Live regions (`role="status"`, `role="alert"`) carry async results.
