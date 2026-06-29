# Dashboard Auth

> How to gate the Previews **dashboard** (control plane). Only the dashboard is
> gated; the `site-server` (`*.previews.hostleaf.cloud`) stays as-is per the PRD
> (shareable on VPN, not SSO'd).

## Status & decision

- **JumpCloud SSO is deferred** — adding JumpCloud requires sign-off from the
  Security team (new OIDC app + client secret). Tracked as a future phase
  (see §5).
- **Interim plan (this doc):** ship **email + password** login with **self-serve
  account creation (sign up)** using **[Better Auth](https://better-auth.com/docs)**,
  backed by the dashboard's existing Postgres (via Drizzle).
- This keeps the auth seam (`ctx.userId` in tRPC) identical to what JumpCloud would
  use, so swapping/adding SSO later is additive — Better Auth supports adding an
  OIDC/JumpCloud provider with no change to the rest of the app.

## 1. Why Better Auth fits here

The dashboard is a standalone full-stack Next.js app (App Router + tRPC + Postgres

- GCS). It already has the auth seam wired and waiting in
  `apps/dashboard/src/server/trpc/init.ts`:

```ts
export const createTRPCContext = async (opts: { headers: Headers }) => {
  return { userId: null as string | null, headers: opts.headers };
};
```

`userProcedure` already rejects when `userId` is null. There is no `middleware.ts`
yet. The DB layer is Drizzle on node-postgres
(`apps/dashboard/src/server/db/index.ts`), so Better Auth's Drizzle adapter drops
straight onto the existing `DATABASE_URL` Postgres.

## 2. Plan — Better Auth (email/password + signup)

> Dependency note: `better-auth` is a new dependency. It is actively maintained and
> the standard TS auth library; flag for the usual security/dependency review when
> we open the MR.

### 2a. Install & secrets

```bash
pnpm --filter dashboard add better-auth
```

Env vars (Better Auth conventions):

- `BETTER_AUTH_SECRET` — encryption secret, min 32 chars (`openssl rand -base64 32`)
- `BETTER_AUTH_URL` — public base URL of the dashboard
  (`http://localhost:3000` locally; `https://previews[-staging].hostleaf.cloud` in
  the cluster)

Add both to `apps/dashboard/src/common/utils/env.ts` (server block) and document in
`env/.env.example`. Locally they live in `env/.env.local`; in the cluster they're
injected at runtime via Vault/external-secrets (same convention as `DATABASE_URL`).

### 2b. Server config — `src/server/auth/index.ts`

```ts
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db, schema } from '@/server/db';
import { env } from '@/utils/env';

export const auth = betterAuth({
  appName: 'Previews',
  // BETTER_AUTH_SECRET / BETTER_AUTH_URL are read from env automatically.
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    // Self-serve signup is on by default with email/password. Set to true once
    // an email sender is wired (see §2g); keep false for the first internal cut.
    requireEmailVerification: false,
    minPasswordLength: 12,
  },
  // CSRF allow-list: the dashboard's own origins.
  trustedOrigins: [env.APP_URL],
  advanced: {
    // Force HTTPS cookies in the cluster; host-only cookie on
    // previews.hostleaf.cloud (do NOT share across subdomains — PRD §8).
    useSecureCookies: env.NODE_ENV === 'production',
    crossSubDomainCookies: { enabled: false },
  },
  rateLimit: { enabled: true, storage: 'database' },
  // Optional: restrict signup to company email domains.
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const allowed = [' '@hostleaf.cloud'];
          if (!allowed.some((d) => user.email.endsWith(d))) {
            throw new Error('Sign up is restricted to email addresses.');
          }
          return { data: user };
        },
      },
    },
  },
});
```

### 2c. Route handler — `src/app/api/auth/[...all]/route.ts`

```ts
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/server/auth';

export const { GET, POST } = toNextJsHandler(auth);
```

Lives alongside the existing `/api/trpc/[trpc]` route; Better Auth owns
`/api/auth/*`.

### 2d. Database schema (auth tables)

Better Auth needs `user`, `session`, `account`, and `verification` tables. Generate
the Drizzle schema, add it to `src/server/db/schema.ts`, then apply with the repo's
existing Drizzle tooling:

```bash
# Generate Better Auth's Drizzle models (merge into schema.ts)
pnpm --filter dashboard exec @better-auth/cli@latest generate

# Apply via the existing drizzle-kit scripts (see apps/dashboard/package.json)
pnpm --filter dashboard db:generate   # create migration
pnpm --filter dashboard db:push       # or db:migrate
```

Keep the existing `projects` table; its `owner` column now stores the Better Auth
`user.id` (or email) of the creator.

### 2e. Client — `src/common/lib/auth-client.ts`

```ts
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient();
// authClient.signUp.email(...), authClient.signIn.email(...),
// authClient.signOut(), authClient.useSession()
```

### 2f. Wire the session into tRPC — `src/server/trpc/init.ts`

```ts
import { auth } from '@/server/auth';

export const createTRPCContext = async (opts: { headers: Headers }) => {
  const session = await auth.api.getSession({ headers: opts.headers });
  return { userId: session?.user?.id ?? null, headers: opts.headers };
};
```

`userProcedure` already enforces the rest (rejects when `userId` is null). The route
handler already forwards `req.headers` into the context.

### 2g. Gate the app — `src/middleware.ts`

Optimistic cookie check at the edge (full session check happens server-side in
tRPC / route handlers):

```ts
import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC = ['/login', '/signup'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.includes(pathname) || getSessionCookie(req)) {
    return NextResponse.next();
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next internals, static assets, the auth + health endpoints.
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico|healthz).*)'],
};
```

### 2h. UI

- `/login` page → email + password form calling `authClient.signIn.email`, with a
  link to `/signup`.
- `/signup` page → email + name + password form calling `authClient.signUp.email`.
- Sign-out action in `dashboard-layout.tsx` (`authClient.signOut()`), and show the
  signed-in user's email.

### 2i. Email (optional, for verification / password reset)

For the first internal cut, `requireEmailVerification: false` keeps signup
frictionless. To enable verification and password reset later, implement
`emailVerification.sendVerificationEmail` and `emailAndPassword.sendResetPassword`
(the org has an `emails` service/repo to send through).

## 3. Security considerations

- **Password hashing**: Better Auth uses scrypt by default — no plaintext, no
  custom crypto. No secrets in the repo; `BETTER_AUTH_SECRET` via
  Vault/external-secrets.
- **Cookies**: host-only, secure session cookie on `previews.hostleaf.cloud`;
  `crossSubDomainCookies` disabled so hosted `*.previews` sites can't read it
  (PRD §8).
- **Rate limiting** enabled (`storage: 'database'`) to throttle credential stuffing
  on `/api/auth/*`.
- **Signup restriction** to email domains via the `databaseHooks.user.create`
  guard (§2b) — narrows the blast radius while the tool is internal-only on VPN.
- **CSRF**: `trustedOrigins` limited to the dashboard origin; keep CSRF/origin
  checks enabled (don't set `disableCSRFCheck`/`disableOriginCheck`).

## 4. Local dev

- Set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL=http://localhost:3000` in
  `env/.env.local`.
- `pnpm infra:up` (Postgres) → `pnpm --filter dashboard db:push` to create auth
  tables → `pnpm dev`.
- Verify Better Auth is mounted: `GET http://localhost:3000/api/auth/ok` →
  `{ "status": "ok" }`.

## 5. Future: JumpCloud SSO (deferred, pending Security approval)

When Security approves, JumpCloud is added as an OIDC provider in the same Better
Auth config (via the `genericOAuth` / `sso` plugin) — additive, no rewrite. The
relevant infra already exists and is the pattern to mirror:

- **JumpCloud is the company OIDC IdP**, wired into ArgoCD via Dex
  (`argocd-applications/special-ops/input/values-gcp-tmra-river-ksa-stg.yaml`):
  issuer `https://oauth.id.jumpcloud.com/`, groups via the `memberOf` claim, scopes
  `openid profile email groups`.
- **Secret pattern**: client ID/secret in Vault
  (`internal/data/secrets/argocd-jumpcloud-oauth`) synced via **external-secrets**
  (`vault-external-secrets` SecretStore).
- **Panels self-auth** behind `internal-ingress-nginx` (no oauth2-proxy; the Gloo
  `external-auth-service` is for backend API JWT only and is disabled in panel
  templates).

Steps when unblocked: register a JumpCloud OIDC app (redirect URIs
`https://previews[-staging].hostleaf.cloud/api/auth/callback/jumpcloud`), store
secrets in Vault (`internal/data/secrets/previews-jumpcloud-oauth`), sync via an
`ExternalSecret`, add the provider to `auth`, and add a "Sign in with JumpCloud"
button. Email/password can then stay (dual login) or be disabled.

## 6. Infra changes (deployment)

When the dashboard ships (PRD rollout phase 3), the Helm chart (mirror
`helm-charts/frontend-services/cpg-control-panel/main/templates/ui.yaml` —
`internal-ingress-nginx` Ingress + Service + Deployment) must inject the auth env at
runtime alongside `DATABASE_URL`/`GCS_*`:

- `BETTER_AUTH_SECRET` (from Vault via `ExternalSecret`)
- `BETTER_AUTH_URL=https://previews[-staging].hostleaf.cloud`

No new infra primitive; ArgoCD `Application` + `everything-gitlab` build/deploy as
planned.

## 7. Open decisions

- Restrict signup to email domains now, or open to any email? (Recommended:
  restrict.)
- Require email verification at launch (needs an email sender), or defer?
- Minimum password policy (default here: 12 chars).
