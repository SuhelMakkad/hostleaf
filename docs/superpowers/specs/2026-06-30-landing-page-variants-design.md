# Landing Page Variants — Design

**Date:** 2026-06-30
**Status:** Approved (design); pending spec review
**Branch:** `feature/landing-page`

## Goal

Hostleaf has no public marketing/landing page — the dashboard app routes
logged-out visitors straight to auth. Build a public landing page for Hostleaf,
modeled on the structure of the `promptandme` landing page (hero → demo →
features → how-it-works → pricing → closing CTA → footer).

Because the visual direction is undecided, build **four distinct variants** at
`/1`–`/4` so they can be compared, with the root `/` serving a gallery index.
The winning variant is promoted to the canonical landing page later (not in this
work).

## Decisions (from brainstorming)

- **Location:** Inside `apps/dashboard` as a new public route group — not a
  separate marketing app. Reuses the existing design system, providers, and
  deploy target.
- **Brand / audience:** Lead with **"Hostleaf"**; copy speaks to **internal
  teams** (PMs, designers, devs sharing static previews/demos/POCs).
- **Scope:** Full page with a **static (non-interactive) upload→URL demo**
  illustration. No real upload, no backend.
- **Theming:** Dark + light, plus a **color-theme selector in the footer**
  (ported from promptandme), driven entirely by hostleaf's existing theme tokens.
- **Variants:** **Four** genuinely distinct layouts at `/1`–`/4`; `/` is an
  index linking to them.
- **Root routing:** **Smart root split by auth** — logged-out visitors see the
  variants index at `/`; logged-in users are redirected to the dashboard, whose
  projects list moves from `/` to `/projects`.

## Existing infrastructure reused

- **Theme providers:** `useColorTheme` / `ColorThemeProvider` /
  `ColorThemeScript` already exist
  (`apps/dashboard/src/common/components/providers/color-theme.tsx`) with themes
  `default | blue | amber | mono | rose`. next-themes drives light/dark/system
  via the existing `ModeToggle`.
- **Pricing source of truth:** `apps/dashboard/src/common/lib/pricing-features.ts`
  derives plan bullets, taglines, and prices from `plan-limits.ts`. The pricing
  section consumes these so it can never claim a limit the server doesn't grant.
- **Brand treatment:** the auth layout
  (`apps/dashboard/src/app/(auth)/layout.tsx`) already establishes a `Leaf`-icon
  logo, "Previews"/"Hostleaf" wordmark, radial-dot backgrounds and blur-blob
  motifs to build on.
- **Shared UI:** `@workspace/ui/components/*` (shadcn, `base-mira`/`mist`),
  Inter (`--font-sans`), Geist Mono (`--font-mono`).
- **Route convention:** `app/(group)/route/page.tsx` re-exports a module page
  component (e.g. `export default BillingPage`).

## Architecture

### Routes — new public group

```
apps/dashboard/src/app/(marketing)/
  layout.tsx        # bare public shell (root layout already provides fonts + providers)
  page.tsx          # variants index; redirects authenticated users → /projects
  1/page.tsx        # → VariantOnePage
  2/page.tsx        # → VariantTwoPage
  3/page.tsx        # → VariantThreePage
  4/page.tsx        # → VariantFourPage
```

The group has **no `AuthGuard`** — it is publicly reachable. `page.tsx`
performs the smart-root behavior: if the visitor has a valid session, redirect
to `/projects`; otherwise render the gallery index.

### Freeing the root path

`/` is currently owned by `(dashboard)/page.tsx` → `ProjectsListPage` (behind
`AuthGuard` + the optimistic `proxy.ts` edge check). To let the marketing group
own `/`:

1. Add `(dashboard)/projects/page.tsx` re-exporting `ProjectsListPage`.
2. Delete `(dashboard)/page.tsx`.
3. Repoint "home = `/`" references to `/projects`: the routes/constants util,
   the `AuthGuard` redirect target, and any post-login redirect
   (`forceRedirectUrl` / proxy default). These are grepped out and updated
   during implementation so navigation and redirects stay correct.

### Shared marketing module

```
src/modules/marketing/
  content.ts                 # single source for copy/data: hero lines, feature
                             #   cards, how-it-works steps, nav + footer links
  components/
    marketing-nav.tsx        # sticky blurred nav + ModeToggle
    marketing-footer.tsx     # footer + ThemeSwitcher
    theme-switcher.tsx       # ported from promptandme; wired to useColorTheme + next-themes
    pricing-section.tsx      # consumes pricing-features.ts (truthful plan data)
    variants-index.tsx       # the "/" gallery linking to /1 … /4
  variants/
    v1/index.tsx + _components/   # "Quiet"
    v2/index.tsx + _components/   # "Spotlight"
    v3/index.tsx + _components/   # "Sprout"
    v4/index.tsx + _components/   # "Console"
```

All variants pull copy from the **same** `content.ts` and pricing from the
**same** `pricing-features.ts`; only layout and visual treatment differ.

### Per-unit responsibilities

- `content.ts` — pure data; no JSX. Changing copy touches one file.
- `marketing-nav` / `marketing-footer` — shared chrome; consume `content.ts`.
- `theme-switcher` — the only component that talks to the theme providers;
  variants stay theme-agnostic and simply use tokens (`bg-primary`, `text-foreground`, …).
- `pricing-section` — owns the plan→UI mapping; reused or restyled per variant
  but always sourced from `pricing-features.ts`.
- Each `variants/vN/index.tsx` — a composition; understandable in isolation,
  swappable without affecting the others.

## Variant directions

Common skeleton for every variant: **nav · hero · static upload→URL demo ·
features · how-it-works · pricing · closing CTA · footer**. All are
theme-token-driven (footer color selector restyles them), dark + light, and
responsive. The **upload→URL demo is a static styled illustration** (no real
upload), rendered differently per variant.

- **`/1` "Quiet"** — Minimal editorial (promptandme baseline). Dot-grid hero
  with radial fade, thin borders, tinted icon chips, generous whitespace. The
  safe, professional default.
- **`/2` "Spotlight"** — Bold marketing energy. Full-bleed dark hero with a
  primary-tinted gradient glow, oversized type, a glassy product card floating
  on shadow, alternating sections.
- **`/3` "Sprout"** — Organic / branded. Soft generous radii, the leaf motif as
  a recurring brand element, blob/organic background shapes tinted by the
  primary token, warmer and friendlier. Brand expressed through shape, not a
  new green palette.
- **`/4` "Console"** — Product / developer-forward. Hero built around a detailed
  browser/terminal mock showing drag-drop → generating → live
  `name.previews.hostleaf.cloud` link with copy button and public/private/shared
  toggle. Geist-Mono accents; "show, don't tell."

## Theming behavior

The footer `ThemeSwitcher` exposes both controls:

- **Mode:** light / dark / system (next-themes, existing `ModeToggle` infra).
- **Color:** `default | blue | amber | mono | rose` via `useColorTheme`.

Selection persists via the existing `color-theme` localStorage key and applies
through the root class set by `ColorThemeScript` (no flash). Variants reference
semantic tokens only, so every variant responds to both controls automatically.

## Content / copy

Tone: direct, concrete, no marketing hyperbole (matching the existing auth-page
voice, e.g. "From HTML file to live URL, share demos and POCs in seconds").
Audience framing for internal teams: stop emailing zip files, share a link with
public / private / shared visibility. Final copy is drafted in `content.ts`
during implementation and reviewed in-app.

## Testing / verification

- Build passes (`turbo build` / app build) with the new routes and the root
  relocation.
- `/`, `/1`–`/4`, and `/projects` all resolve; logged-in `/` redirects to
  `/projects`; logged-out `/` renders the index.
- Existing auth redirects and post-login navigation land on `/projects`.
- Each variant renders in light + dark and across all five color themes without
  layout breakage; responsive at mobile + desktop widths.
- Manual visual review in-app (this is design exploration; no automated visual
  regression).

## Non-goals

- No real file upload, interactivity, or backend work.
- No auth changes beyond the root-split redirect.
- No SEO/blog/marketing pages beyond the landing variants.
- No new color theme (e.g. green) added to the design system.
- No variant is deleted; the winner is promoted to canonical `/` in later work.
