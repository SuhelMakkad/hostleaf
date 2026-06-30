# Landing Page Variants Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **REQUIRED for variant tasks (9–12):** Use the `frontend-design` skill when composing each variant's JSX. The plan fixes the files, sections, data contract, and acceptance criteria; the skill produces the polished, distinctive markup.

**Goal:** Add a public Hostleaf landing page with four distinct visual variants at `/1`–`/4` and a gallery index at `/`, while relocating the authenticated dashboard home from `/` to `/projects`.

**Architecture:** A new public route group `(marketing)` inside `apps/dashboard`, served to logged-out visitors. The edge proxy (`src/proxy.ts`) is widened to treat the marketing routes as public and to redirect logged-in visitors off `/` to `/projects`. All variants share one `content.ts` data module and a `pricing-section` sourced from the existing `pricing-features.ts`, so they stay consistent and truthful; only layout/visual treatment differs. Theming reuses the existing next-themes + `useColorTheme` providers, exposed through a footer `ThemeSwitcher`.

**Tech Stack:** Next.js 16 (App Router, `proxy.ts` edge gate), React 19, Tailwind v4, shadcn/`@workspace/ui` (base-mira), next-themes, vitest + @testing-library/react.

---

## Conventions (read once)

- **Path aliases** (`apps/dashboard/tsconfig.json`): `@/*` → `src/common/*`, `@/modules/*` → `src/modules/*`, `@/server/*` → `src/server/*`. Shared UI: `@workspace/ui/components/*`.
- **Route → module pattern:** a route `page.tsx` re-exports a module page component (e.g. `export default BillingPage`). Keep page files thin; real composition lives under `src/modules/`.
- **Buttons are dashboard-scale** (compact: default `h-7 text-xs`). For landing CTAs, pass an explicit size className, e.g. `className="h-11 px-6 text-sm"`. Use the `render` prop for links: `<Button render={<Link href="/signup" />}>Start free</Button>`.
- **Theme tokens only** in variants — `bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, `border-border`, etc. Never hardcode hex/oklch. This is what makes the footer color selector restyle every variant.
- **Width:** `sized-container` utility = `max-w-5xl` with horizontal padding (defined in `@workspace/ui/globals.css`).
- **Commands** run from `apps/dashboard/`: `pnpm test:unit`, `pnpm typecheck`, `pnpm lint`, `pnpm build:local`.

---

## File structure

**Create:**
- `src/app/(marketing)/page.tsx` — `/` gallery index (re-exports `MarketingIndexPage`)
- `src/app/(marketing)/1/page.tsx` … `4/page.tsx` — variant routes
- `src/app/(dashboard)/projects/page.tsx` — relocated projects list
- `src/modules/marketing/content.ts` — copy/data (no JSX)
- `src/modules/marketing/index.ts` — barrel re-exporting page components
- `src/modules/marketing/components/theme-switcher.tsx`
- `src/modules/marketing/components/marketing-nav.tsx`
- `src/modules/marketing/components/marketing-footer.tsx`
- `src/modules/marketing/components/pricing-section.tsx`
- `src/modules/marketing/pages/index/index.tsx` — `MarketingIndexPage` (gallery)
- `src/modules/marketing/variants/v1/index.tsx` (+ `_components/`)
- `src/modules/marketing/variants/v2/index.tsx` (+ `_components/`)
- `src/modules/marketing/variants/v3/index.tsx` (+ `_components/`)
- `src/modules/marketing/variants/v4/index.tsx` (+ `_components/`)
- `src/__test__/proxy.test.ts`
- `src/modules/marketing/components/__test__/pricing-section.test.tsx`

**Modify:**
- `src/common/constants/routes.ts` — flip `home` to `/projects`, add `landing`
- `src/proxy.ts` — marketing routes public + smart-root redirect
- `src/app/(dashboard)/page.tsx` — **delete**

---

### Task 1: Relocate the authenticated home to `/projects`

**Files:**
- Modify: `src/common/constants/routes.ts`
- Create: `src/app/(dashboard)/projects/page.tsx`
- Delete: `src/app/(dashboard)/page.tsx`

`routes.home` is consumed everywhere to mean "the projects list" (sidebar logo, breadcrumbs, nav config, admin-guard, post-login redirect, project-detail back-links). Flipping its value cleanly repoints all of them; the marketing index takes `/` via a new `landing` key.

- [ ] **Step 1: Update route constants**

In `src/common/constants/routes.ts`, change the `home` value and add `landing`:

```ts
export const routes = {
  home: '/projects',
  landing: '/',
  login: '/login',
  signup: '/signup',
  profile: '/profile',
  billing: '/billing',
  usage: '/usage',
  labels: '/labels',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminProjects: '/admin/projects',
  project: (id: string) => `/projects/${id}`,
  projectEdit: (id: string) => `/projects/${id}/edit`,
} as const;
```

- [ ] **Step 2: Create the relocated projects route**

Create `src/app/(dashboard)/projects/page.tsx` (mirrors the old root page):

```tsx
import { ProjectsListPage } from '@/modules/projects/pages/list';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'Projects' });

export default ProjectsListPage;
```

- [ ] **Step 3: Delete the old root dashboard page**

```bash
git rm src/app/\(dashboard\)/page.tsx
```

- [ ] **Step 4: Verify the nav active-state pattern still matches**

Open `src/common/components/layout/navigation-config.ts`. The Projects entry uses `href: routes.home` and `activePatterns: [routes.home, '/projects/*']`. With `routes.home === '/projects'` this is now `['/projects', '/projects/*']` — correct, no change needed. Confirm by reading the file.

- [ ] **Step 5: Typecheck**

Run: `pnpm typecheck`
Expected: PASS (no references to a now-missing symbol; `routes.home` consumers compile unchanged).

- [ ] **Step 6: Commit**

```bash
git add src/common/constants/routes.ts src/app/\(dashboard\)/projects/page.tsx
git commit -m "Move authenticated home from / to /projects"
```

---

### Task 2: Open the edge proxy for marketing + smart-root redirect

**Files:**
- Modify: `src/proxy.ts`
- Test: `src/__test__/proxy.test.ts`

The proxy currently redirects every logged-out visitor on any non-public route to `/login`, and only redirects logged-in users away from the auth pages. We need: marketing routes (`/`, `/1`–`/4`) reachable while logged out, and logged-in visitors on `/` sent to `/projects`. The proxy is a pure function — TDD it.

- [ ] **Step 1: Write the failing test**

Create `src/__test__/proxy.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';

const req = (path: string, opts?: { session?: boolean }) =>
  new NextRequest(`http://localhost${path}`, {
    headers: opts?.session ? { cookie: 'wos-session=token' } : {},
  });

const locationOf = (res: Response | undefined) => res?.headers.get('location');

describe('proxy edge gate', () => {
  it('lets logged-out visitors see the landing index', () => {
    const res = proxy(req('/'));
    expect(locationOf(res)).toBeNull(); // NextResponse.next() — no redirect
  });

  it('lets logged-out visitors see each marketing variant', () => {
    for (const p of ['/1', '/2', '/3', '/4']) {
      expect(locationOf(proxy(req(p)))).toBeNull();
    }
  });

  it('redirects logged-out visitors on a gated route to /login', () => {
    expect(locationOf(proxy(req('/projects')))).toContain('/login');
  });

  it('redirects logged-in visitors off the landing root to /projects', () => {
    expect(locationOf(proxy(req('/', { session: true })))).toContain('/projects');
  });

  it('redirects logged-in visitors off the auth pages to /projects', () => {
    expect(locationOf(proxy(req('/login', { session: true })))).toContain('/projects');
  });

  it('lets logged-in visitors through to a gated route', () => {
    expect(locationOf(proxy(req('/projects', { session: true })))).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:unit src/__test__/proxy.test.ts`
Expected: FAIL — current proxy redirects logged-out `/` to `/login`, so the first test fails.

- [ ] **Step 3: Update the proxy**

Rewrite the body of `src/proxy.ts` (keep the file header comment and `config` matcher unchanged):

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { routes } from '@/constants/routes';

const AUTH_ROUTES: string[] = [routes.login, routes.signup];
// Publicly reachable marketing pages: the landing gallery + the four variants.
const MARKETING_ROUTES: string[] = [routes.landing, '/1', '/2', '/3', '/4'];
const PUBLIC_ROUTES: string[] = [...AUTH_ROUTES, ...MARKETING_ROUTES];

const SESSION_COOKIE = 'wos-session';

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = req.cookies.has(SESSION_COOKIE);

  // Signed-in users have no business on the auth pages or the marketing root —
  // send them to the dashboard.
  const redirectsAuthedAway = AUTH_ROUTES.includes(pathname) || pathname === routes.landing;
  if (hasSession && redirectsAuthedAway) {
    const url = req.nextUrl.clone();
    url.pathname = routes.home;
    return NextResponse.redirect(url);
  }

  if (PUBLIC_ROUTES.includes(pathname) || hasSession) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = routes.login;
  return NextResponse.redirect(url);
}
```

Leave the existing `export const config = { matcher: [...] }` block as-is.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test:unit src/__test__/proxy.test.ts`
Expected: PASS (all 6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/proxy.ts src/__test__/proxy.test.ts
git commit -m "Make marketing routes public and redirect authed users off landing root"
```

---

### Task 3: Marketing content module (single source of copy/data)

**Files:**
- Create: `src/modules/marketing/content.ts`

Pure data, no JSX, importable by server and client. Final wording can be tuned later; these are concrete, on-brand starting strings (internal-teams audience, direct tone).

- [ ] **Step 1: Create the content module**

```ts
// Single source of copy/data for all landing variants. No JSX — importable by
// both server and client components. Pricing lives in pricing-features.ts.
import type { LucideIcon } from 'lucide-react';
import { Globe, Lock, PencilLine, Share2, Upload, Zap } from 'lucide-react';

export const BRAND_NAME = 'Hostleaf';
export const SITE_HOST = 'previews.hostleaf.cloud';

export const hero = {
  eyebrow: 'Static hosting for internal teams',
  title: 'From HTML file to a link your team can open.',
  subtitle:
    'Drop a folder or a single file and Hostleaf gives you a shareable URL in seconds. Keep it public, lock it to your team, or invite specific people.',
  primaryCta: { label: 'Start free', href: '/signup' },
  secondaryCta: { label: 'See pricing', href: '#pricing' },
};

export type Feature = { icon: LucideIcon; title: string; description: string };

export const features: Feature[] = [
  {
    icon: Zap,
    title: 'Instant deploys',
    description: 'Drop a folder or zip and your site is live on a real URL in seconds — no build step.',
  },
  {
    icon: Lock,
    title: 'Private by choice',
    description: 'Public, team-only, or invite specific emails. The right people see it; nobody else does.',
  },
  {
    icon: Globe,
    title: 'Custom subdomains',
    description: `Pick a memorable name at ${SITE_HOST} and rename it whenever the project does.`,
  },
  {
    icon: PencilLine,
    title: 'Edit in the browser',
    description: 'Tweak HTML, CSS, and JS inline — changes go live without a redeploy.',
  },
];

export type Step = { icon: LucideIcon; title: string; description: string };

export const steps: Step[] = [
  { icon: Upload, title: 'Upload', description: 'Drag in your static files or a zip.' },
  { icon: Zap, title: 'Get a URL', description: `We host it at a name.${SITE_HOST} link.` },
  { icon: Share2, title: 'Share', description: 'Send the link — set who can open it.' },
];

export const navLinks = [
  { label: 'Features', href: '#features' },
  { label: 'Pricing', href: '#pricing' },
];

export const closing = {
  title: 'Stop emailing zip files.',
  subtitle: 'Give your team one link instead. Start free, upgrade when you outgrow it.',
  cta: { label: 'Start free', href: '/signup' },
};

export const footerTagline =
  'Static site hosting for internal demos, POCs, and previews. From HTML file to live URL in seconds.';
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/modules/marketing/content.ts
git commit -m "Add marketing content module"
```

---

### Task 4: Footer ThemeSwitcher (mode + color), ported to hostleaf

**Files:**
- Create: `src/modules/marketing/components/theme-switcher.tsx`

Ported from promptandme, wired to hostleaf's `useColorTheme` (`default | blue | amber | mono | rose`) and next-themes. `ColorThemeProvider` + `ThemeProvider` are already mounted in `GlobalProviders`, so this works inside any marketing page.

- [ ] **Step 1: Create the component**

```tsx
'use client';

import { COLOR_THEMES, useColorTheme } from '@/components/providers/color-theme';
import { cn } from '@/utils/cn';
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';

const MODES = [
  { value: 'light', Icon: SunIcon, label: 'Light' },
  { value: 'dark', Icon: MoonIcon, label: 'Dark' },
  { value: 'system', Icon: MonitorIcon, label: 'System' },
] as const;

// One swatch per color theme. The class is just the dot preview; selecting it
// flips the root palette via useColorTheme.
const SWATCHES: Record<(typeof COLOR_THEMES)[number], string> = {
  default: 'bg-violet-500',
  blue: 'bg-blue-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  mono: 'bg-zinc-900 dark:bg-zinc-100',
};

export const ThemeSwitcher = () => {
  const { theme, setTheme } = useTheme();
  const { colorTheme, setColorTheme } = useColorTheme();

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-1">
        {MODES.map(({ value, Icon, label }) => {
          const active = theme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={active}
              aria-label={label}
              className={cn(
                'flex size-7 items-center justify-center rounded-md border transition-colors',
                active
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-border text-muted-foreground hover:border-primary/40'
              )}
            >
              <Icon className="size-3.5" />
            </button>
          );
        })}
      </div>
      <div className="flex gap-1.5">
        {COLOR_THEMES.map((id) => {
          const active = colorTheme === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setColorTheme(id)}
              aria-pressed={active}
              aria-label={id}
              className={cn(
                'size-6 rounded-full border-2 transition-transform',
                active ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                SWATCHES[id]
              )}
            />
          );
        })}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: PASS. (Confirms `COLOR_THEMES` and `useColorTheme` are exported from `@/components/providers/color-theme` — they are.)

- [ ] **Step 3: Commit**

```bash
git add src/modules/marketing/components/theme-switcher.tsx
git commit -m "Add marketing footer theme switcher"
```

---

### Task 5: Shared marketing footer

**Files:**
- Create: `src/modules/marketing/components/marketing-footer.tsx`

- [ ] **Step 1: Create the footer**

```tsx
import { Leaf } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { BRAND_NAME, footerTagline, navLinks } from '@/modules/marketing/content';
import { ThemeSwitcher } from './theme-switcher';

export const MarketingFooter = () => {
  return (
    <footer className="mt-24 border-t pt-10 pb-12">
      <div className="sized-container grid gap-8 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="bg-primary/10 text-primary inline-flex size-6 items-center justify-center rounded-md">
              <Leaf className="size-3.5" />
            </span>
            {BRAND_NAME}
          </div>
          <p className="text-muted-foreground max-w-xs text-xs">{footerTagline}</p>
        </div>

        <div className="flex flex-col gap-2 text-xs">
          <span className="text-muted-foreground text-[0.65rem] font-medium tracking-wider uppercase">
            Product
          </span>
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-primary w-fit">
              {l.label}
            </Link>
          ))}
          <Link href={routes.signup} className="hover:text-primary w-fit">
            Sign up
          </Link>
        </div>

        <div className="flex flex-col gap-2 text-xs">
          <span className="text-muted-foreground text-[0.65rem] font-medium tracking-wider uppercase">
            Theme
          </span>
          <ThemeSwitcher />
        </div>
      </div>

      <div className="sized-container text-muted-foreground mt-10 text-[0.65rem]">
        © {new Date().getFullYear()} {BRAND_NAME}.
      </div>
    </footer>
  );
};
```

- [ ] **Step 2: Typecheck + lint**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/modules/marketing/components/marketing-footer.tsx
git commit -m "Add shared marketing footer"
```

---

### Task 6: Shared marketing nav

**Files:**
- Create: `src/modules/marketing/components/marketing-nav.tsx`

A sensible default nav. Variants may render it directly or build their own styled header — but this is the baseline used by V1 and the index.

- [ ] **Step 1: Create the nav**

```tsx
'use client';

import { Button } from '@workspace/ui/components/button';
import { Leaf } from 'lucide-react';
import Link from 'next/link';
import { ModeToggle } from '@/components/theme-toggle';
import { routes } from '@/constants/routes';
import { BRAND_NAME, navLinks } from '@/modules/marketing/content';

export const MarketingNav = () => {
  return (
    <div className="bg-background/75 sticky top-0 z-20 w-full py-3 backdrop-blur-md">
      <nav className="sized-container flex items-center gap-2">
        <Link
          href={routes.landing}
          className="me-auto flex items-center gap-2 text-sm font-semibold tracking-tight"
        >
          <span className="bg-primary/10 text-primary inline-flex size-6 items-center justify-center rounded-md">
            <Leaf className="size-3.5" />
          </span>
          {BRAND_NAME}
        </Link>

        {navLinks.map((l) => (
          <Button key={l.href} size="sm" variant="ghost" render={<Link href={l.href} />}>
            {l.label}
          </Button>
        ))}

        <Button size="sm" variant="ghost" render={<Link href={routes.login} />}>
          Sign in
        </Button>
        <Button size="sm" render={<Link href={routes.signup} />}>
          Start free
        </Button>
        <ModeToggle />
      </nav>
    </div>
  );
};
```

- [ ] **Step 2: Typecheck + lint**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/modules/marketing/components/marketing-nav.tsx
git commit -m "Add shared marketing nav"
```

---

### Task 7: Pricing section (truthful, from source of truth)

**Files:**
- Create: `src/modules/marketing/components/pricing-section.tsx`
- Test: `src/modules/marketing/components/__test__/pricing-section.test.tsx`

Derives every tier from `plan-limits.ts` + `pricing-features.ts`. Server component (no hooks).

- [ ] **Step 1: Write the failing render test**

Create `src/modules/marketing/components/__test__/pricing-section.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PricingSection } from '../pricing-section';

describe('PricingSection', () => {
  it('renders all three plan tiers with labels', () => {
    render(<PricingSection />);
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText('Standard')).toBeInTheDocument();
    expect(screen.getByText('Pro')).toBeInTheDocument();
  });

  it('shows the standard monthly price from the pricing source of truth', () => {
    render(<PricingSection />);
    // PLAN_PRICING.standard.monthly === 6
    expect(screen.getByText(/\$6/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test:unit src/modules/marketing/components/__test__/pricing-section.test.tsx`
Expected: FAIL — `PricingSection` does not exist yet.

- [ ] **Step 3: Implement the pricing section**

Create `src/modules/marketing/components/pricing-section.tsx`:

```tsx
import { Button } from '@workspace/ui/components/button';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { PLAN_LABELS, PLAN_SLUGS, type PlanSlug } from '@/lib/plan-limits';
import { PLAN_PRICING, PLAN_TAGLINE, planFeatures } from '@/lib/pricing-features';
import { cn } from '@/utils/cn';

const priceLabel = (plan: PlanSlug): string =>
  plan === 'free' ? 'Free' : `$${PLAN_PRICING[plan].monthly}`;

export const PricingSection = () => {
  return (
    <section id="pricing" className="sized-container py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-primary text-xs font-medium tracking-widest uppercase">Pricing</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance">
          Start free. Upgrade when your team outgrows it.
        </h2>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {PLAN_SLUGS.map((plan) => {
          const featured = plan === 'standard';
          return (
            <div
              key={plan}
              className={cn(
                'flex flex-col rounded-2xl border p-6',
                featured ? 'border-primary ring-primary/20 ring-2' : 'border-border'
              )}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold">{PLAN_LABELS[plan]}</h3>
                {featured && (
                  <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[0.65rem] font-medium">
                    Popular
                  </span>
                )}
              </div>
              <p className="text-muted-foreground mt-1 text-xs">{PLAN_TAGLINE[plan]}</p>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight">{priceLabel(plan)}</span>
                {plan !== 'free' && <span className="text-muted-foreground text-xs">/mo</span>}
              </div>

              <ul className="mt-6 flex flex-1 flex-col gap-2.5">
                {planFeatures(plan).map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs">
                    <Check className="text-primary mt-0.5 size-3.5 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <Button
                className="mt-6 h-10"
                variant={featured ? 'default' : 'outline'}
                render={<Link href={routes.signup} />}
              >
                {plan === 'free' ? 'Get started' : `Choose ${PLAN_LABELS[plan]}`}
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test:unit src/modules/marketing/components/__test__/pricing-section.test.tsx`
Expected: PASS (both tests).

- [ ] **Step 5: Commit**

```bash
git add src/modules/marketing/components/pricing-section.tsx src/modules/marketing/components/__test__/pricing-section.test.tsx
git commit -m "Add pricing section sourced from plan limits"
```

---

### Task 8: Variants index page + module barrel + route wiring (`/`)

**Files:**
- Create: `src/modules/marketing/pages/index/index.tsx`
- Create: `src/modules/marketing/index.ts`
- Create: `src/app/(marketing)/page.tsx`

Get `/` resolving to a working gallery before building variants. The barrel will export variant pages too (added in later tasks); start it with the index and stub variant exports added as each variant lands.

- [ ] **Step 1: Create the gallery page component**

Create `src/modules/marketing/pages/index/index.tsx`:

```tsx
import { Leaf } from 'lucide-react';
import Link from 'next/link';
import { BRAND_NAME } from '@/modules/marketing/content';

const VARIANTS = [
  { href: '/1', name: 'Quiet', blurb: 'Minimal, editorial, lots of whitespace.' },
  { href: '/2', name: 'Spotlight', blurb: 'Bold dark hero, gradient glow, big type.' },
  { href: '/3', name: 'Sprout', blurb: 'Organic leaf motifs, soft and friendly.' },
  { href: '/4', name: 'Console', blurb: 'Product-forward, terminal/browser mocks.' },
];

export const MarketingIndexPage = () => {
  return (
    <main className="sized-container flex min-h-dvh flex-col justify-center py-20">
      <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <span className="bg-primary/10 text-primary inline-flex size-6 items-center justify-center rounded-md">
          <Leaf className="size-3.5" />
        </span>
        {BRAND_NAME}
      </div>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Landing page variants</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Four directions to compare. Open each and use the footer to switch theme + color.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {VARIANTS.map((v) => (
          <Link
            key={v.href}
            href={v.href}
            className="hover:border-primary group rounded-2xl border p-6 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold">{v.name}</span>
              <span className="text-muted-foreground group-hover:text-primary text-xs">
                {v.href} →
              </span>
            </div>
            <p className="text-muted-foreground mt-2 text-sm">{v.blurb}</p>
          </Link>
        ))}
      </div>
    </main>
  );
};
```

- [ ] **Step 2: Create the module barrel**

Create `src/modules/marketing/index.ts`:

```ts
export { MarketingIndexPage } from './pages/index';
export { VariantOnePage } from './variants/v1';
export { VariantTwoPage } from './variants/v2';
export { VariantThreePage } from './variants/v3';
export { VariantFourPage } from './variants/v4';
```

> Note: the variant exports below don't exist yet. To keep the build green between tasks, temporarily comment out the four variant lines and uncomment each as its task completes. Re-enable all four after Task 13.

For now, the barrel should contain only:

```ts
export { MarketingIndexPage } from './pages/index';
```

- [ ] **Step 3: Wire the `/` route**

Create `src/app/(marketing)/page.tsx`:

```tsx
import { MarketingIndexPage } from '@/modules/marketing';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'Hostleaf — Landing variants' });

export default MarketingIndexPage;
```

- [ ] **Step 4: Verify route resolves and dashboard still works**

Run: `pnpm typecheck`
Expected: PASS. Then run `pnpm dev`, visit `http://localhost:3000/` logged out → gallery renders; visit `/projects` → dashboard (redirects to `/login` if no session). Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add src/modules/marketing/pages src/modules/marketing/index.ts src/app/\(marketing\)/page.tsx
git commit -m "Add marketing variants gallery at /"
```

---

### Task 9: Variant 1 — "Quiet" (reference implementation, full)

**Files:**
- Create: `src/modules/marketing/variants/v1/index.tsx`
- Create: `src/modules/marketing/variants/v1/_components/hero-demo.tsx`
- Create: `src/app/(marketing)/1/page.tsx`
- Modify: `src/modules/marketing/index.ts` (enable `VariantOnePage`)

This is the fully-specified baseline; variants 2–4 follow its file shape but with distinct design languages. Use the `frontend-design` skill to refine, but the structure below is complete and buildable as written.

- [ ] **Step 1: Create the static upload→URL demo illustration**

Create `src/modules/marketing/variants/v1/_components/hero-demo.tsx`:

```tsx
import { Check, Copy, FileCode2 } from 'lucide-react';
import { SITE_HOST } from '@/modules/marketing/content';

// Static, non-interactive illustration of the upload → URL result. Pure visual.
export const HeroDemo = () => {
  return (
    <div className="bg-card mx-auto w-full max-w-md rounded-xl border shadow-sm">
      <div className="flex items-center gap-1.5 border-b px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-rose-400/70" />
        <span className="size-2.5 rounded-full bg-amber-400/70" />
        <span className="size-2.5 rounded-full bg-emerald-400/70" />
      </div>
      <div className="space-y-3 p-4">
        <div className="border-border/70 flex items-center gap-3 rounded-lg border border-dashed p-3">
          <FileCode2 className="text-muted-foreground size-5" />
          <div className="text-xs">
            <p className="font-medium">index.html</p>
            <p className="text-muted-foreground">12 KB · uploaded</p>
          </div>
          <Check className="text-primary ms-auto size-4" />
        </div>
        <div className="bg-muted/50 flex items-center gap-2 rounded-lg px-3 py-2.5 font-mono text-xs">
          <span className="text-muted-foreground truncate">https://</span>
          <span className="text-foreground truncate">demo.{SITE_HOST}</span>
          <Copy className="text-muted-foreground ms-auto size-3.5 shrink-0" />
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Create the variant page**

Create `src/modules/marketing/variants/v1/index.tsx`:

```tsx
import { Button } from '@workspace/ui/components/button';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { MarketingFooter } from '@/modules/marketing/components/marketing-footer';
import { MarketingNav } from '@/modules/marketing/components/marketing-nav';
import { PricingSection } from '@/modules/marketing/components/pricing-section';
import { closing, features, hero, steps } from '@/modules/marketing/content';
import { HeroDemo } from './_components/hero-demo';

export const VariantOnePage = () => {
  return (
    <>
      <MarketingNav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)] bg-[radial-gradient(circle_at_1px_1px,var(--border)_1px,transparent_0)] bg-size-[24px_24px] opacity-60"
        />
        <div className="sized-container relative grid gap-12 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-primary text-xs font-medium tracking-widest uppercase">
              {hero.eyebrow}
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              {hero.title}
            </h1>
            <p className="text-muted-foreground mt-5 max-w-md text-sm leading-relaxed">
              {hero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button className="h-11 px-6 text-sm" render={<Link href={hero.primaryCta.href} />}>
                {hero.primaryCta.label}
              </Button>
              <Button
                variant="outline"
                className="h-11 px-6 text-sm"
                render={<Link href={hero.secondaryCta.href} />}
              >
                {hero.secondaryCta.label}
              </Button>
            </div>
          </div>
          <HeroDemo />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="sized-container py-20">
        <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-balance">
          Everything you need to share a static site.
        </h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, description }) => (
            <div key={title} className="border-border rounded-2xl border p-5">
              <span className="bg-primary/10 text-primary inline-flex size-9 items-center justify-center rounded-lg">
                <Icon className="size-4.5" />
              </span>
              <h3 className="mt-4 text-sm font-semibold">{title}</h3>
              <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/30 border-y py-20">
        <div className="sized-container">
          <h2 className="text-3xl font-semibold tracking-tight">Three steps, no build config.</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {steps.map(({ icon: Icon, title, description }, i) => (
              <div key={title} className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="bg-background text-primary inline-flex size-8 items-center justify-center rounded-full border text-xs font-semibold">
                    {i + 1}
                  </span>
                  <Icon className="text-muted-foreground size-4" />
                </div>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="text-muted-foreground text-xs leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PricingSection />

      {/* Closing CTA */}
      <section className="relative overflow-hidden border-t">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)] bg-[radial-gradient(circle_at_1px_1px,var(--border)_1px,transparent_0)] bg-size-[24px_24px] opacity-60"
        />
        <div className="sized-container relative flex flex-col items-center py-24 text-center">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-balance">
            {closing.title}
          </h2>
          <p className="text-muted-foreground mt-3 max-w-md text-sm">{closing.subtitle}</p>
          <Button className="mt-8 h-11 px-6 text-sm" render={<Link href={closing.cta.href} />}>
            {closing.cta.label}
          </Button>
          <ul className="text-muted-foreground mt-6 flex flex-wrap justify-center gap-4 text-xs">
            <li className="flex items-center gap-1.5">
              <Check className="text-primary size-3.5" /> Free tier, no card
            </li>
          </ul>
        </div>
      </section>

      <MarketingFooter />
    </>
  );
};
```

- [ ] **Step 3: Wire the route + enable the barrel export**

Create `src/app/(marketing)/1/page.tsx`:

```tsx
import { VariantOnePage } from '@/modules/marketing';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'Hostleaf — Variant 1' });

export default VariantOnePage;
```

In `src/modules/marketing/index.ts`, add:

```ts
export { VariantOnePage } from './variants/v1';
```

- [ ] **Step 4: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS. Then `pnpm dev`, open `/1`, toggle light/dark and each color swatch in the footer — layout holds, colors follow the theme. Check mobile width (DevTools ~390px). Stop dev server.

- [ ] **Step 5: Commit**

```bash
git add src/modules/marketing/variants/v1 src/app/\(marketing\)/1 src/modules/marketing/index.ts
git commit -m "Add landing variant 1 (Quiet)"
```

---

### Task 10: Variant 2 — "Spotlight" (bold dark hero)

**Files:**
- Create: `src/modules/marketing/variants/v2/index.tsx`
- Create: `src/modules/marketing/variants/v2/_components/` (as needed for the hero/demo)
- Create: `src/app/(marketing)/2/page.tsx`
- Modify: `src/modules/marketing/index.ts` (enable `VariantTwoPage`)

**Use the `frontend-design` skill.** Same section skeleton as V1 (nav · hero · demo · features · how-it-works · `<PricingSection />` · closing · `<MarketingFooter />`), pulling all copy from `content.ts`. Export must be named `VariantTwoPage`.

**Design language (must differ clearly from V1):**
- Full-bleed hero with a dark band (`bg-foreground text-background` or a `bg-primary` panel) and a primary-tinted gradient **glow** (blur-blob via `bg-primary/30 blur-3xl` absolutely positioned, like the auth layout's decorative blobs).
- Oversized headline (`text-5xl sm:text-6xl`), centered.
- The upload→URL demo presented as a **glassy floating card** with strong shadow (`shadow-2xl`, `ring-1 ring-border`, slight rotate or overlap into the next section).
- Feature cards with subtle gradient borders or elevated surfaces; alternating left/right section rhythm.
- Still **theme-token driven** — the glow uses `bg-primary`, surfaces use `bg-card`/`bg-background`, so all five color themes + dark mode work.

**Acceptance criteria:**
- [ ] Renders the full section set with `content.ts` data and reuses `<PricingSection />` + `<MarketingFooter />`.
- [ ] Visually distinct from V1 (dark/gradient hero vs. minimal grid).
- [ ] `pnpm typecheck && pnpm lint` PASS.
- [ ] Renders correctly in light + dark across all five color themes; responsive at mobile + desktop.
- [ ] Route `/2` wired; `VariantTwoPage` exported from the barrel.

- [ ] **Commit:** `git commit -m "Add landing variant 2 (Spotlight)"`

---

### Task 11: Variant 3 — "Sprout" (organic / branded)

**Files:**
- Create: `src/modules/marketing/variants/v3/index.tsx` (+ `_components/`)
- Create: `src/app/(marketing)/3/page.tsx`
- Modify: `src/modules/marketing/index.ts` (enable `VariantThreePage`)

**Use the `frontend-design` skill.** Same skeleton and data contract as V1. Export named `VariantThreePage`.

**Design language (must differ clearly from V1 and V2):**
- Organic, friendly: generous radii (`rounded-3xl`), soft layered backgrounds, blob/organic shapes (absolutely-positioned `bg-primary/10 blur-2xl` rounded blobs).
- The **Leaf** motif recurs as a brand element (section markers, the how-it-works connectors). Brand is expressed through **shape**, not a new green palette — tints come from the `primary` token.
- Warmer card treatment, hand-drawn-feel step connectors (dashed lines/curves).
- Demo illustration styled as a soft rounded card nestled among organic shapes.

**Acceptance criteria:**
- [ ] Full section set, `content.ts` data, reuses `<PricingSection />` + `<MarketingFooter />`.
- [ ] Visually distinct from V1 and V2 (organic/soft vs. minimal vs. bold).
- [ ] No hardcoded green — uses `primary` token tints so all themes work.
- [ ] `pnpm typecheck && pnpm lint` PASS; light/dark × 5 themes; responsive.
- [ ] Route `/3` wired; `VariantThreePage` exported.

- [ ] **Commit:** `git commit -m "Add landing variant 3 (Sprout)"`

---

### Task 12: Variant 4 — "Console" (product / developer-forward)

**Files:**
- Create: `src/modules/marketing/variants/v4/index.tsx` (+ `_components/`)
- Create: `src/app/(marketing)/4/page.tsx`
- Modify: `src/modules/marketing/index.ts` (enable `VariantFourPage`)

**Use the `frontend-design` skill.** Same skeleton and data contract as V1. Export named `VariantFourPage`.

**Design language (must differ clearly from V1–V3):**
- Product-forward "show, don't tell." Hero centered on a **detailed browser/terminal mock** of the flow: drag-drop → "generating…" → live `name.previews.hostleaf.cloud` link with a copy button and a public/private/shared visibility toggle (static, illustrative).
- Monospace accents using the existing `--font-mono` (Geist Mono) — apply via `font-mono` on URLs, file names, and the terminal panel.
- Feature rows styled like real UI (chips, status dots), a "deploy in 3 steps" block with terminal-ish styling.
- Theme-token driven; mono color theme should look especially sharp here.

**Acceptance criteria:**
- [ ] Full section set, `content.ts` data, reuses `<PricingSection />` + `<MarketingFooter />`.
- [ ] Visually distinct from V1–V3 (product/terminal-forward).
- [ ] `pnpm typecheck && pnpm lint` PASS; light/dark × 5 themes; responsive.
- [ ] Route `/4` wired; `VariantFourPage` exported; all four barrel exports now active.

- [ ] **Commit:** `git commit -m "Add landing variant 4 (Console)"`

---

### Task 13: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Unit tests**

Run: `pnpm test:unit`
Expected: PASS — including `proxy.test.ts` and `pricing-section.test.tsx`, and no regressions in existing tests.

- [ ] **Step 2: Typecheck + lint**

Run: `pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 3: Production build**

Run: `pnpm build:local`
Expected: build succeeds; the route manifest lists `/`, `/1`, `/2`, `/3`, `/4`, and `/projects`. No "two pages resolve to /" or missing-module errors.

- [ ] **Step 4: Manual route + auth matrix (dev server)**

Run `pnpm dev`, then verify:
- Logged out: `/` → gallery; `/1`–`/4` → variants; `/projects` → redirects to `/login`.
- Logged in: `/` → redirects to `/projects`; `/projects` → dashboard projects list; sidebar logo/breadcrumb "Projects" link → `/projects`.
- Post-login (sign in) lands on `/projects`.
- Footer on each variant: light/dark/system toggle works; all five color swatches restyle the page; selection persists across reload.
Stop the dev server.

- [ ] **Step 5: Final commit (if any fixes were needed)**

```bash
git add -A
git commit -m "Verify landing variants build, routes, and theming"
```

---

## Self-review notes (author)

- **Spec coverage:** routing/root-split (Tasks 1–2, 7, 12 matrix), public group + 4 variants + index (Tasks 7–12), shared content + footer theme selector (Tasks 3–6), truthful pricing from source of truth (Task 7), dark+light × color themes (verified per variant + Task 12), non-goals respected (no upload backend, no auth changes beyond root-split, no new green theme) — all covered.
- **No new color theme:** the "Sprout" variant uses `primary`-token tints only (Task 10 acceptance), honoring the spec's non-goal.
- **Type consistency:** variant exports are `VariantOnePage`…`VariantFourPage`, the index is `MarketingIndexPage`, all surfaced through `src/modules/marketing/index.ts`; route files import from `@/modules/marketing`. `routes.home` = `/projects`, `routes.landing` = `/`.
- **Build-green between tasks:** the barrel only exports what exists; variant exports are enabled as each variant lands (noted in Task 8 Step 2 and each variant task).
