# site-server (Cloudflare Worker)

Serves hosted static sites from Cloudflare R2 on the per-project wildcard
subdomain `*.previews.hostleaf.cloud`. A TypeScript Worker that replaces the
former Go service with identical behavior.

## What it does

- **Resolve** the Host's first label → project `{id, visibility}` via Neon
  (`@neondatabase/serverless`), cached in Workers **KV** (`RESOLVER_CACHE`).
- **Serve** `<id>/<path>` from R2 over the S3 API (`aws4fetch`): `index.html`
  fallback, optional `404.html`, `ETag`/`If-None-Match` → 304, security headers,
  and `Cache-Control` (`public, max-age=60` public; `private, no-store` private).
- **Gate** private/shared sites: verify the per-site HMAC access token (cookie
  `__preview_access`), else redirect to the dashboard `/access` handshake. The
  token format is byte-compatible with the dashboard
  (`apps/dashboard/src/server/auth/site-access.ts`) — see `src/access.test.ts`.
- **Edge cache** public responses in `caches.default`.
- **Account** per-project request/byte traffic into `project_traffic` (async via
  `ctx.waitUntil`).
- **Purge** endpoint `POST /internal/cache/purge` (bearer `PREVIEWS_PURGE_TOKEN`):
  invalidates KV resolver entries (`subdomains`) and edge content (`urls`).

## Layout

| File                  | Responsibility                                    |
| --------------------- | ------------------------------------------------- |
| `src/index.ts`        | fetch handler, routing, serving, access handshake |
| `src/env.ts`          | typed Worker bindings/config                      |
| `src/lib/resolver.ts` | subdomain → project (Neon + KV)                   |
| `src/lib/storage.ts`  | R2/S3 object reads (aws4fetch)                    |
| `src/lib/traffic.ts`  | per-request traffic upsert                        |
| `src/routes/purge.ts` | cache-purge endpoint                              |
| `src/utils/access.ts` | HMAC token verification + cookie parsing          |
| `src/utils/paths.ts`  | host/path mapping + content types                 |

Tests live in `__tests__/` folders next to the code they cover.

## Develop

```bash
cp .dev.vars.example .dev.vars   # fill in DATABASE_URL (Neon dev branch)
pnpm dev                         # wrangler dev on :8787
pnpm test                        # unit tests
pnpm typecheck
```

Storage points at the local MinIO container (`docker compose`, see the repo
README). The Worker needs Neon's HTTP protocol, so for end-to-end local serving
point `DATABASE_URL` at a Neon dev branch shared with the dashboard.

## Deploy

```bash
wrangler kv namespace create RESOLVER_CACHE   # paste id into wrangler.toml
wrangler secret put DATABASE_URL              # + STORAGE_*, PREVIEWS_* secrets
pnpm deploy
```

Secrets `PREVIEWS_ACCESS_SECRET` / `PREVIEWS_PURGE_TOKEN` must equal the
dashboard's `SITE_ACCESS_SECRET` / `SITE_SERVER_PURGE_TOKEN`.
