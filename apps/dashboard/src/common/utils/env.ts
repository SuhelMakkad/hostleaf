import { createEnv } from '@t3-oss/env-nextjs';
import * as z from 'zod';

export const env = createEnv({
  server: {
    // Postgres metadata store (projects, owners, …). In-cluster this points at
    // the existing infra Postgres; locally at the docker-compose container.
    DATABASE_URL: z.url(),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    // Absolute base URL of the dashboard; used to build shareable links and
    // as the sign-out/redirect origin.
    APP_URL: z.url(),
    // --- WorkOS (identity provider) -------------------------------------------
    // Auth is delegated to WorkOS User Management (social OAuth: Google + GitHub).
    // See previews/docs/AUTH.md. All secrets are injected at runtime via
    // Vault/external-secrets in the cluster (same convention as DATABASE_URL).
    // Server API key, starts with `sk_`.
    WORKOS_API_KEY: z.string().min(1).startsWith('sk_'),
    // Environment client id, starts with `client_`.
    WORKOS_CLIENT_ID: z.string().min(1).startsWith('client_'),
    // Symmetric key that seals the session cookie. Min 32 chars; generate with
    // `openssl rand -base64 32`.
    WORKOS_COOKIE_PASSWORD: z.string().min(32),
    // OAuth callback URL, must exactly match a redirect URI registered in the
    // WorkOS dashboard and the `/auth/callback` route. Differs per environment.
    WORKOS_REDIRECT_URI: z.url(),
    // Webhook signing secret from the WorkOS dashboard (Webhooks → endpoint).
    // Powers the `user.created` → welcome-email route. Optional so environments
    // without the webhook still boot; the route returns 503 while unset.
    WORKOS_WEBHOOK_SECRET: z.string().min(1).optional(),
    // --- MCP server (AI-agent access) -----------------------------------------
    // AI agents reach the same project actions over the Model Context Protocol,
    // authenticated with WorkOS AuthKit as the OAuth 2.1 Authorization Server
    // (the MCP route is the Resource Server). See src/server/mcp/.
    // AuthKit domain — the token issuer + JWKS base, e.g. https://your-slug.authkit.app
    // (or a custom domain). NOT derivable from WORKOS_CLIENT_ID; copy it from the
    // WorkOS dashboard. Optional so non-MCP environments still boot; the MCP route
    // throws a clear error if invoked while unset.
    WORKOS_AUTHKIT_DOMAIN: z.url().optional(),
    // Public URL of the MCP endpoint. Used as the JWT audience and the
    // protected-resource `resource` identifier, so it MUST match the Resource
    // Indicator registered in the WorkOS dashboard exactly (e.g.
    // https://dashboard.hostleaf.cloud/api/mcp). Optional alongside the domain.
    MCP_SERVER_URL: z.url().optional(),
    // S3-compatible object store backing hosted sites: <bucket>/<id>/<path>.
    // Production is Cloudflare R2; local dev is MinIO (docker-compose). The same
    // code path targets both — only the endpoint/creds differ. R2 endpoint is
    // https://<account-id>.r2.cloudflarestorage.com; MinIO is http://localhost:9000.
    STORAGE_ENDPOINT: z.url(),
    STORAGE_BUCKET: z.string().min(1),
    STORAGE_ACCESS_KEY_ID: z.string().min(1),
    STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
    // R2 ignores region but the S3 client requires one; "auto" is R2's convention.
    STORAGE_REGION: z.string().min(1).default('auto'),
    // Path-style addressing (bucket in the URL path, not the host). Required for
    // MinIO locally; R2 accepts it too. Set "true" in local dev, omit in prod.
    STORAGE_FORCE_PATH_STYLE: z
      .string()
      .optional()
      .transform((v) => v === 'true'),
    // Origin of the site-server Worker, used to purge its KV subdomain resolver
    // cache and edge content cache on create/rename/upload/delete so changes
    // propagate immediately. Both this and the token are optional — when unset,
    // purge is skipped and changes simply take effect after the cache TTL.
    SITE_SERVER_INTERNAL_URL: z.url().optional(),
    // Shared bearer token guarding the Worker's cache-purge endpoint (must match
    // its HOSTLEAF_PURGE_TOKEN). Injected at runtime by the platform.
    SITE_SERVER_PURGE_TOKEN: z.string().min(1).optional(),
    // Shared HMAC secret used to sign the short-lived per-site access tokens that
    // gate private/shared sites (must match the Worker's HOSTLEAF_ACCESS_SECRET).
    // Min 32 chars; generate with `openssl rand -base64 32`. Optional so
    // public-only environments still boot, but it MUST be set (and identical on
    // both apps) wherever non-public visibility is used — otherwise the /access
    // handshake can't mint tokens.
    SITE_ACCESS_SECRET: z.string().min(32).optional(),
    // --- Email (AWS SES) --------------------------------------------------------
    // Transactional email (welcome email on signup) rendered by @workspace/emails
    // and sent from src/server/features/email/. All optional so environments
    // without SES still boot — the sender no-ops with a log while SES_FROM_EMAIL
    // is unset. AWS credentials are resolved by the SDK's default provider chain
    // (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_REGION runtime env vars)
    // and are intentionally not validated here.
    // Verified SES sender identity; "Hostleaf <hello@hostleaf.cloud>" is fine.
    SES_FROM_EMAIL: z.string().min(1).optional(),
    // SES region override when it differs from AWS_REGION.
    SES_REGION: z.string().min(1).optional(),
    // Custom SES endpoint for local dev (LocalStack); unset in production.
    SES_ENDPOINT: z.url().optional(),
    // --- Stripe (billing) -----------------------------------------------------
    // Tier subscriptions (Free/Standard/Pro). All optional so environments
    // without billing configured still boot — the billing router/webhook throw a
    // clear error if invoked while unset, and plan resolution falls back to Free.
    // Secret API key, starts with `sk_`. Injected at runtime (Vault/Vercel).
    STRIPE_SECRET_KEY: z.string().startsWith('sk_').optional(),
    // Webhook signing secret from `stripe listen` / the dashboard, starts `whsec_`.
    STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),
    // Price ids (price_…) for each paid tier × cadence. Drive the static billing
    // catalog (price → plan) used by checkout and webhook sync.
    STRIPE_PRICE_STANDARD_MONTHLY: z.string().startsWith('price_').optional(),
    STRIPE_PRICE_STANDARD_ANNUAL: z.string().startsWith('price_').optional(),
    STRIPE_PRICE_PRO_MONTHLY: z.string().startsWith('price_').optional(),
    STRIPE_PRICE_PRO_ANNUAL: z.string().startsWith('price_').optional(),
  },
  client: {
    // Which deployment this build targets. Inlined into the client bundle at
    // build time, so each environment is built from its own env/ file.
    NEXT_PUBLIC_APP_ENV: z.enum(['local', 'production']).default('local'),
    // Host suffix where hosted sites are served. The share URL for a project
    // is `<scheme>://<id>.<host>` (https everywhere except local localhost).
    //   local:      localhost:8787   (site-server Worker via wrangler dev)
    //   production: hostleaf.cloud
    NEXT_PUBLIC_SITE_HOST: z.string().min(1),
    NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => value === 'true'),
    NEXT_PUBLIC_GA_ID: z
      .string()
      .regex(/^G-[A-Z0-9]+$/)
      .optional(),
    // Meta (Facebook) Pixel id — numeric. Optional; ad tracking is skipped when unset.
    NEXT_PUBLIC_META_PIXEL_ID: z.string().regex(/^\d+$/).optional(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_SITE_HOST: process.env.NEXT_PUBLIC_SITE_HOST,
    NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS: process.env.NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS,
    NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
    NEXT_PUBLIC_META_PIXEL_ID: process.env.NEXT_PUBLIC_META_PIXEL_ID,
  },
});
