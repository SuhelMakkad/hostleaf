import { createEnv } from '@t3-oss/env-nextjs';
import * as z from 'zod';

export const env = createEnv({
  server: {
    // Postgres metadata store (projects, owners, …). In-cluster this points at
    // the existing infra Postgres; locally at the docker-compose container.
    DATABASE_URL: z.url(),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    // Absolute base URL of the dashboard; used to build shareable links and
    // as Better Auth's base URL (cookie domain, callback origins).
    APP_URL: z.url(),
    // Better Auth encryption secret (signs sessions/cookies). Min 32 chars;
    // generate with `openssl rand -base64 32`. Injected at runtime via
    // Vault/external-secrets in the cluster (same convention as DATABASE_URL).
    BETTER_AUTH_SECRET: z.string().min(32),
    // GCS bucket backing hosted sites (gs://<GCS_BUCKET>/<uuid>/<path>).
    // Access is via Workload Identity in-cluster (ambient credentials); set
    // GOOGLE_APPLICATION_CREDENTIALS to a key file path for local dev.
    GCS_BUCKET: z.string().min(1),
    GCS_PROJECT_ID: z.string().min(1).optional(),
    // Override the GCS endpoint. Unset in-cluster (real GCS via Workload
    // Identity); locally points at the fake-gcs-server emulator so no GCP
    // credentials are needed (e.g. http://localhost:4443).
    GCS_API_ENDPOINT: z.url().optional(),
    // Internal base URL of the Go site-server, used to purge its subdomain
    // resolver cache on rename so the change propagates immediately. Both this
    // and the token are optional — when unset, purge is skipped and renames
    // simply take effect after the site-server's cache TTL.
    SITE_SERVER_INTERNAL_URL: z.url().optional(),
    // Shared bearer token guarding the site-server's cache-purge endpoint
    // (must match its PREVIEWS_PURGE_TOKEN). Injected at runtime in-cluster.
    SITE_SERVER_PURGE_TOKEN: z.string().min(1).optional(),
    // Shared HMAC secret used to sign the short-lived per-site access tokens that
    // gate private/shared sites (must match the site-server's
    // PREVIEWS_ACCESS_SECRET). Min 32 chars; generate with `openssl rand -base64
    // 32`. Optional so public-only environments still boot, but it MUST be set
    // (and identical on both apps) wherever non-public visibility is used —
    // otherwise the /access handshake can't mint tokens.
    SITE_ACCESS_SECRET: z.string().min(32).optional(),
    // Comma-separated allow-list of emails granted the `admin` role on signup
    // (bootstraps the first admins of the usage dashboard). Existing users must
    // be promoted manually — the create hook only fires for new accounts.
    ADMIN_EMAILS: z.string().optional(),
  },
  client: {
    // Which deployment this build targets. Inlined into the client bundle at
    // build time, so each environment is built from its own env/ file.
    NEXT_PUBLIC_APP_ENV: z.enum(['local', 'staging', 'production']).default('local'),
    // Host suffix where hosted sites are served. The share URL for a project
    // is `<scheme>://<id>.<host>` (https everywhere except local localhost).
    //   local:      localhost:8080
    //   staging:    previews-staging.hostleaf.cloud
    //   production: previews.hostleaf.cloud
    NEXT_PUBLIC_SITE_HOST: z.string().min(1),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_SITE_HOST: process.env.NEXT_PUBLIC_SITE_HOST,
  },
});
