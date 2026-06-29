# Dashboard Auth

> How the Previews **dashboard** (control plane) is gated. Only the dashboard is
> gated; the `site-server` (`*.previews.hostleaf.cloud`) stays as-is per the PRD
> (shareable on VPN, not SSO'd). Private/shared sites are gated separately by the
> per-site access handshake — see §6.

## Decision

Identity is delegated to **[WorkOS](https://workos.com/docs)** User Management.

- **Social login only — Google + GitHub.** No email/password, no passwords stored
  anywhere.
- **Custom branded UI, headless.** We keep our own split-screen `(auth)` page; its
  buttons deep-link straight to Google/GitHub via the WorkOS Node SDK. We do **not**
  use `@workos-inc/authkit-nextjs` — its `getSignInUrl()` can't deep-link to a
  provider (it only routes through the hosted AuthKit screen).
- **Role & suspension via WorkOS user metadata.** Each user's `role`
  (`admin`/`member`) and `suspended` flag live in WorkOS user metadata — no
  organizations or RBAC. Admins manage both from the admin users page;
  `ADMIN_EMAILS` is a bootstrap fallback so the first admin can sign in before any
  metadata is set.

The auth seam is `ctx.userId` / `ctx.permissions` in tRPC
(`apps/dashboard/src/server/trpc/init.ts`); `userProcedure` rejects when there's no
session and `adminProcedure` rejects without the `admin` permission.

## 1. Architecture

- **Identity store:** WorkOS. Users are created just-in-time on first Google/GitHub
  login.
- **Session:** a host-only **sealed-session cookie** (`wos-session`, keyed by
  `WORKOS_COOKIE_PASSWORD`), verified server-side on every request and transparently
  refreshed when the access token expires. The edge proxy only checks cookie
  *presence* (optimistic); the authoritative check is server-side.
- **Admin:** `getSession()` reads the user's metadata `role` (falling back to the
  `ADMIN_EMAILS` bootstrap list) and grants a synthetic `admin` permission, so the
  permission-based guard stays the single check downstream. No org memberships.
- **Suspension:** `getSession()` returns `null` (and clears the cookie) when the
  user's metadata `suspended` flag is set; `completeLogin` rejects suspended users.
  Because metadata is only re-read from WorkOS on session refresh, suspension takes
  effect within the WorkOS access-token lifetime (new logins are blocked instantly).
- **App data unchanged:** `projects.owner` / `labels.owner` / `projectShares.email`
  key off the WorkOS user's **email**. There are no local auth tables.

## 2. Code map

| Concern               | File                                              |
| --------------------- | ------------------------------------------------- |
| WorkOS client/session | `src/server/auth/index.ts`                        |
| OAuth callback        | `src/app/auth/callback/route.ts`                  |
| Sign-in/out actions   | `src/modules/auth/actions.ts`                     |
| Social buttons (UI)   | `src/modules/auth/components/social-buttons.tsx`  |
| tRPC context + guards | `src/server/trpc/init.ts`                         |
| Edge gate             | `src/proxy.ts`                                     |
| Per-site handshake    | `src/app/access/route.ts` + `.../site-access.ts`  |

### Sign-in flow

1. The `(auth)` page renders "Continue with Google" / "Continue with GitHub".
2. The button calls the `startLogin` server action, which builds a provider-specific
   authorization URL (`getAuthorizationUrl({ provider, redirectUri, state })`) and
   redirects straight to the provider. The post-login target rides in OAuth `state`.
3. `/auth/callback` exchanges the `code` (`authenticateWithCode` with
   `session: { sealSession: true, cookiePassword }`), sets the host-only sealed
   cookie, and redirects to the validated `next`.

### Sign-out

`signOutAction` is a **POST server action** (sign-out mutates state — never a GET).
It clears the cookie and redirects to the WorkOS logout URL.

## 3. Environment

Server vars (validated in `src/common/utils/env.ts`, documented in `env/.env.example`):

- `WORKOS_API_KEY` (`sk_…`)
- `WORKOS_CLIENT_ID` (`client_…`)
- `WORKOS_COOKIE_PASSWORD` (min 32 chars — `openssl rand -base64 32`)
- `WORKOS_REDIRECT_URI` (must exactly match a redirect URI registered in WorkOS and
  the `/auth/callback` route; differs per environment)
- `ADMIN_EMAILS` (comma-separated; bootstrap admins — these emails are always admin
  even without metadata, so the first admin can sign in and manage the rest)

Locally these live in `env/.env.local`; in the cluster they're injected at runtime
via Vault/external-secrets (same convention as `DATABASE_URL`).

## 4. WorkOS dashboard setup (one-time)

1. Create an application; note the API key + client id.
2. Under **Authentication → OAuth providers**, enable **Google** and **GitHub** (with
   each provider's OAuth client id/secret). Leave email/password disabled.
3. Register the redirect URI(s) (`http://localhost:3000/auth/callback` and the
   staging/production equivalents) in the Applications redirect-URI list.

No organizations or roles need to be configured — admin is the `ADMIN_EMAILS` list.

## 5. Security considerations

- **No passwords** anywhere — social OAuth only; PKCE/state handled by the WorkOS SDK.
- **Cookies:** host-only, `secure` in production, `sameSite: lax`; never shared across
  subdomains so hosted `*.previews` sites can't read the dashboard session (PRD §8).
- **Admin gate:** the synthetic `admin` permission, derived from the metadata `role`
  (or the `ADMIN_EMAILS` bootstrap list).
- **Suspension:** suspended users are locked out (session cleared, new logins
  rejected); admins can't suspend or demote themselves (enforced server-side).
- **Open redirect:** the `next` target (login `state` and the `/access` handshake) is
  validated to same-site, path-relative URLs only.

## 6. Per-site access (private/shared sites)

Unchanged by this migration. The site-server redirects unauthenticated viewers of a
private/shared site to `GET /access?next=<preview URL>`, which verifies the dashboard
session (`getSession()`), checks `canViewProject`, and mints a short-lived
HMAC-signed token (`SITE_ACCESS_SECRET`) that the preview host sets as a host-only
cookie. See `src/app/access/route.ts` and `src/server/auth/site-access.ts`.

## 7. Local dev

1. `cp env/.env.example env/.env.local` and fill in the `WORKOS_*` values from the
   dashboard (use a WorkOS test environment + a local redirect URI).
2. `pnpm infra:up` (Postgres) → `pnpm --filter dashboard db:migrate` (drops the
   legacy auth tables / applies app schema) → `pnpm --filter dashboard dev`.
3. Add yourself to `ADMIN_EMAILS` so you get admin access.

## 8. Admin user management

The admin users page lists every WorkOS user (name, email, role, project count,
status) and lets admins:

- **Promote / demote** — writes `metadata.role` (`setUserRole`).
- **Suspend / unsuspend** — writes/clears `metadata.suspended` (`setUserSuspended`).

Both take effect on the target's next session refresh (within the WorkOS
access-token lifetime); a suspended user is blocked from new logins immediately.
Admins can't change their own role or suspend themselves. There is no password
management (OAuth only). The very first admin comes from `ADMIN_EMAILS`.
