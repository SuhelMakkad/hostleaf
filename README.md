# HOSTLEAF

Internal static-site hosting — an internal Vercel/GitHub-Pages alternative. PMs
and designers upload static files and get a shareable URL
`https://<id>.hostleaf.cloud`. See [docs/PRD.md](docs/PRD.md) for the
full design.

Two apps in a pnpm monorepo:

- **`apps/dashboard`** — Next.js control plane (UI + API). Mints projects,
  issues presigned upload URLs to Cloudflare R2, lists/deletes files. Metadata in
  Postgres (Neon in production). Hosted on Vercel.
- **`apps/site-server`** — a Cloudflare Worker that streams the hosted sites from
  R2, one project per `<id>` subdomain, on `*.hostleaf.cloud`.

## Architecture

```text
Browser ─► hostleaf.cloud ──────────► Vercel: dashboard (Next.js)
        │                                          │  S3 client ──► R2 (writes / presign)
        │                                          └─ node-postgres ──► Neon
        └─► *.hostleaf.cloud ─► Worker ─► site-server (R2 reads, access tokens,
                                                   traffic, KV resolver cache, edge cache)
```

R2 is the single source of truth: the dashboard writes, the Worker reads. Both
reach R2 over the S3 API, so the same code targets **MinIO** locally and **R2**
in production.

## Local development

Everything runs locally with **no cloud account required for storage** — Postgres
and a [MinIO](https://min.io) (S3-compatible) store run in Docker; the two apps
run on the host for fast iteration.

> **Database caveat:** the dashboard talks to Postgres over TCP (local container
> works), but the Worker uses Neon's serverless (HTTP) driver, which a plain
> local Postgres does not speak. For end-to-end local serving, point **both** the
> dashboard's `DATABASE_URL` and the Worker's `.dev.vars` `DATABASE_URL` at the
> same **Neon dev branch**. Dashboard-only work (no Worker) is fine against the
> local Postgres container.

### Prerequisites

- Docker (Compose v2)
- Node 20+ and `pnpm`

### Quickstart

```bash
pnpm install

# 1. Backing infra: Postgres + MinIO (creates the `hostleaf` bucket, waits)
pnpm infra:up

# 2. Configure env
cp apps/dashboard/env/.env.example apps/dashboard/env/.env.local
cp apps/site-server/.dev.vars.example apps/site-server/.dev.vars
#    (for end-to-end serving, set the same Neon DATABASE_URL in both)

# 3. Apply the database schema
pnpm db:migrate

# 4. Seed a sample hosted site (optional)
pnpm seed:r2             # -> http://test.localhost:8787

# 5. Run the apps (separate terminals)
pnpm site-server:dev     # site-server Worker (wrangler) on :8787
pnpm dev                 # Next.js dashboard on http://localhost:3000
```

Open <http://test.localhost:8787> to see the seeded site, and
<http://localhost:3000> for the dashboard. The MinIO console is at
<http://localhost:9001> (`hostleaf` / `hostleaf-secret`).

### How the pieces map locally

| Concern        | Production                             | Local                                                                        |
| -------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| Metadata DB    | Neon (pooled, `sslmode=require`)       | `postgres` container `localhost:5492` (dashboard) / Neon dev branch (Worker) |
| Object storage | Cloudflare R2 (S3 API)                 | MinIO at `http://localhost:9000` (`STORAGE_ENDPOINT`)                        |
| Serving layer  | Worker on `*.hostleaf.cloud`  | `wrangler dev` on `*.localhost:8787`                                         |
| Site URL       | `https://<id>.hostleaf.cloud` | `http://<id>.localhost:8787`                                                 |

**Subdomains:** `*.localhost` resolves to `127.0.0.1` in all modern browsers with
zero setup, so the per-project subdomain model works locally exactly as in
production. The Worker reads the first Host label as the subdomain.

### Scripts

| Command                | What it does                                                 |
| ---------------------- | ------------------------------------------------------------ |
| `pnpm infra:up`        | Start Postgres + MinIO, create the bucket, wait until ready  |
| `pnpm infra:down`      | Stop the infra containers                                    |
| `pnpm infra:reset`     | Stop and wipe all local data (Postgres volume + MinIO files) |
| `pnpm infra:logs`      | Tail infra logs                                              |
| `pnpm db:migrate`      | Apply committed Drizzle migrations                           |
| `pnpm db:studio`       | Open Drizzle Studio                                          |
| `pnpm seed:r2`         | Upload a sample site to MinIO (`test.localhost:8787`)        |
| `pnpm site-server:dev` | Run the site-server Worker (wrangler dev) on :8787           |
| `pnpm dev`             | Run the Next.js dashboard on :3000                           |
| `pnpm test`            | Run dashboard + Worker unit tests                            |
| `pnpm typecheck`       | Typecheck both apps                                          |

### Analytics

See [GA4 reporting and rollout](docs/analytics.md) for the web stream settings,
event definitions, activation funnel and release checks.

### Deployment

- **Cloudflare:** create the R2 bucket and a KV namespace, paste the KV id into
  `apps/site-server/wrangler.toml`, set the Worker secrets (`wrangler secret put …`),
  and `pnpm site-server:deploy`. The route `*.hostleaf.cloud/*` is in
  `wrangler.toml`; point `hostleaf.cloud` at Vercel.
- **Vercel:** deploy `apps/dashboard` as a Next.js project (root directory
  `apps/dashboard`), set the runtime env (Neon `DATABASE_URL`, R2 `STORAGE_*`,
  `APP_URL`, secrets), and attach the custom domain `hostleaf.cloud`.
- **Neon:** create the project, run `pnpm db:migrate` against the pooled URL.

The `HOSTLEAF_ACCESS_SECRET`/`HOSTLEAF_PURGE_TOKEN` on the Worker must equal the
dashboard's `SITE_ACCESS_SECRET`/`SITE_SERVER_PURGE_TOKEN`.

### Notes

- **`db:migrate` vs `db:push`:** `db:migrate` applies the committed SQL migrations
  and is non-interactive — prefer it. `db:push` syncs the schema directly but
  prompts interactively.
- Local data lives in `./.data` (gitignored); `pnpm infra:reset` clears it.
