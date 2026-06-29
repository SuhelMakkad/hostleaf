# Previews

Internal static-site hosting — an internal Vercel/GitHub-Pages alternative. PMs
and designers upload static files and get a shareable URL
`https://<id>.previews.hostleaf.cloud`. See [docs/PRD.md](docs/PRD.md) for the
full design.

Two apps in a pnpm monorepo:

- **`apps/dashboard`** — Next.js control plane (UI + API). Mints projects,
  uploads files to GCS, lists/deletes. Metadata in Postgres.
- **`apps/site-server`** — Go service that streams the hosted sites from GCS,
  one project per `<id>` subdomain.

## Local development

Everything runs locally with **no GCP account and no credentials**. Postgres and
a GCS emulator ([`fake-gcs-server`](https://github.com/fsouza/fake-gcs-server))
run in Docker; the two apps run on the host for fast iteration.

### Prerequisites

- Docker (Compose v2)
- Node 20+ and `pnpm`
- Go 1.26+ (only to run/work on `site-server`)

### Quickstart

```bash
pnpm install

# 1. Backing infra: Postgres + GCS emulator (waits until healthy)
pnpm infra:up

# 2. Apply the database schema
pnpm db:migrate

# 3. Seed a sample hosted site (optional, but lets you test serving now)
pnpm seed:gcs            # -> http://test.localhost:8080

# 4. Run the apps (separate terminals)
pnpm site-server:dev     # Go static-site server on :8080
pnpm dev                 # Next.js dashboard on http://localhost:3000
```

Open <http://test.localhost:8080> to see the seeded site, and
<http://localhost:3000> for the dashboard.

### How the pieces map locally

| Concern | Production | Local |
|---|---|---|
| Metadata DB | infra Postgres (Vault creds) | `postgres` container, `localhost:5492` |
| Object storage | `gs://previews` via Workload Identity | `fake-gcs-server` at `http://localhost:4443` (`GCS_API_ENDPOINT`) |
| Site URL | `https://<id>.previews.hostleaf.cloud` | `http://<id>.localhost:8080` |

**Subdomains:** `*.localhost` resolves to `127.0.0.1` in all modern browsers
with zero setup, so the per-project subdomain model works locally exactly as in
production. `site-server` reads the first Host label as the project id
(`PREVIEWS_DOMAIN=localhost` locally).

**No GCP credentials needed:** `GCS_API_ENDPOINT` (set in `env/.env.local`)
points the dashboard's GCS client at the emulator; `site-server` uses
`STORAGE_EMULATOR_HOST=localhost:4443`. Leave both unset to use real GCS via
Workload Identity in-cluster.

### Scripts

| Command | What it does |
|---|---|
| `pnpm infra:up` | Start Postgres + GCS emulator, wait until healthy |
| `pnpm infra:down` | Stop the infra containers |
| `pnpm infra:reset` | Stop and wipe all local data (Postgres volume + GCS files) |
| `pnpm infra:logs` | Tail infra logs |
| `pnpm db:migrate` | Apply committed Drizzle migrations |
| `pnpm db:studio` | Open Drizzle Studio |
| `pnpm seed:gcs` | Upload a sample site to the emulator (`test.localhost:8080`) |
| `pnpm site-server:dev` | Run the Go site-server on :8080 against the emulator |
| `pnpm dev` | Run the Next.js dashboard on :3000 |

### Notes

- **`db:migrate` vs `db:push`:** `db:migrate` applies the committed SQL
  migrations and is non-interactive — prefer it. `db:push` syncs the schema
  directly but prompts interactively.
- **The GCS emulator's `-public-host` is pinned to `localhost:4443`.** The Go
  client's object reads use the XML-style download path, which `fake-gcs-server`
  only routes when the request Host matches `-public-host`. That's why both apps
  run on the host (reaching the emulator at `localhost:4443`) rather than inside
  Compose, where they'd reach it as `gcs:4443` and reads would 404.
- Local data lives in `./.data` (gitignored); `pnpm infra:reset` clears it.
