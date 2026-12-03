# Design system notes

A calm enterprise look: light content area, dark sidebar, one brand blue, and status colour used only to carry meaning. It
is desktop-first (1280–1920 px) and meets WCAG 2.1 AA.

## Tokens (`src/styles/tokens.css`)

Feature code uses semantic Tailwind classes only (`bg-card`, `text-muted-foreground`, `text-danger`, `bg-simulated-subtle` …),
never hex values.

| Group | Tokens | Notes |
|---|---|---|
| Surfaces | `background` #f7f8fa, `card` #fff, `surface-secondary` #f1f3f5, `surface-hover` | Panels are white cards on a grey canvas |
| Text | `foreground`, `subtle-foreground` #525d6b, `muted-foreground` #5d6977 | `muted` is ≥ 4.5:1 on every surface (checked by axe) |
| Brand | `primary`, `primary-subtle`, `brand-*` | Links, primary actions, the recommended supplier |
| Status | `success`, `warning`, `danger`, `info`, `neutral` (+ `-subtle`) | Always paired with an icon or text, never colour alone |
| Simulated | `simulated`, `simulated-subtle` (violet) | Reserved for "Simulated" badges and mock mode |
| Sidebar | `sidebar-*` | Default dark slate. Users can pick Slate, Navy, Graphite, Forest, Plum or Light under user menu → Sidebar colour. The choice is stored per browser (`localStorage ui.sidebarTheme`) and applied as `html[data-sidebar-theme]`. Every theme keeps text at ≥ 4.5:1 (see `docs/screenshots/sidebar-themes.png`). An abstract background layer (soft glows, rings top-right, contour waves at the bottom, tinted with the theme highlight) sits behind the menu. It is decorative CSS (`globals.css`, `src/assets/sidebar-*.svg`), faint enough to keep text contrast, and can be switched off under Sidebar colour → Abstract background (`html[data-sidebar-art="off"]`) |

**Type sizes:** page title, section title, 13 px body, 12 px support (`text-support`), tabular figures for money and
quantities (`tabular`).

## Layout

- **Shell:** sidebar (collapsible to icons) + 60 px topbar + scrolling `<main id="main">` (one landmark) + skip link.
- **Topbar:**
  - breadcrumbs: earlier crumbs drop at narrower widths, and the current crumb never shrinks;
  - Ctrl/Cmd+K search;
  - SSE status;
  - notifications bell;
  - demo/mock indicator;
  - user menu.
- **Detail pages:** two columns (`xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`).
  - Each column is `grid min-w-0 grid-cols-1` so wide tables scroll inside their panel instead of pushing into the
    next column.
  - Panels (`Panel`) are `min-w-0`.
- **Approval decision bar:** sticky at the bottom of the package column, inset as a card.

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
