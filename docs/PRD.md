# Implementation Plan: Previews — Internal Static Site Hosting

> A simple, internal Vercel/GitHub-Pages alternative ("Previews"). PMs and designers upload static
> HTML (single or multiple files) and get a shareable URL
> `https://<uuid>.previews.hostleaf.cloud` that renders their site.
>
> **Hosting note (updated):** the platform now runs on a Cloudflare + Railway + Neon stack rather
> than GCP/Kubernetes. Object storage is **Cloudflare R2** (S3-compatible); the serving layer is a
> **Cloudflare Worker** on `*.previews.hostleaf.cloud`; the dashboard runs as a container on
> **Railway**; metadata is **Neon** Postgres. Sections below that describe GCS/Workload Identity,
> the Go service, or Helm/ArgoCD reflect the original design — see §3/§5/§9 for the current shape.

## 1. Goal & constraints

- Internal users create a "project", upload one or many static files, and get a URL
  `https://<uuid>.previews.hostleaf.cloud` that renders their site.
- **Static files only** — no per-project server runtimes. The only long-lived backend is the platform itself.
- Serving layer is a **Cloudflare Worker** streaming from R2.
- Control plane is a **Next.js app** (frontend + backend/API routes), hosted on Railway.
- Codebase is a **pnpm monorepo** with both apps under `apps/`.

### Repository layout (pnpm monorepo)

```text
.
├── pnpm-workspace.yaml
├── package.json                 # root: shared scripts, dev tooling
├── docker-compose.yml           # local Postgres + MinIO
├── apps/
│   ├── dashboard/               # Next.js (frontend + backend/API routes) — control plane
│   │   ├── package.json
│   │   └── Dockerfile           # deployed to Railway
│   └── site-server/             # Cloudflare Worker — serves hosted static sites from R2
│       ├── package.json
│       ├── wrangler.toml
│       └── src/index.ts
└── packages/                    # (optional) shared TS config, types, ui
```

`pnpm-workspace.yaml` includes `apps/*` (and `packages/*`). Both apps are TypeScript; the Worker is
built and deployed with `wrangler`.

## 3. Architecture

```text
Browser
   │  https://<uuid>.previews.hostleaf.cloud
   ▼
Cloudflare  ── wildcard DNS + TLS for *.previews.hostleaf.cloud
   │  Worker route "*.previews.hostleaf.cloud/*"
   ▼
apps/site-server (Cloudflare Worker)
   │  Host header → subdomain → uuid → R2 object stream
   │  + per-site access tokens, KV resolver cache, edge content cache, traffic
   ▼
Cloudflare R2  s3://previews/<uuid>/<path>
   ▲  writes via presigned PUT (browser → R2) and server ops (rename/delete)
   │
apps/dashboard (Next.js on Railway, auth-gated)  ── metadata in Neon Postgres
```

Everything that scales per-project lives in **R2 object prefixes**, not in the platform. The
Cloudflare/DNS/Worker resources are provisioned **once**; adding a project never touches infra.

## 5. Component 1 — `site-server` (serving layer)

A stateless **Cloudflare Worker** at `apps/site-server`, on the route `*.previews.hostleaf.cloud/*`:

1. Read `Host` header → take the first label as the subdomain → resolve to `uuid` + visibility via
   Neon (cached in Workers KV).
2. Map request path → R2 object `s3://previews/<uuid>/<path>` (path-traversal-safe).
3. Directory/empty path → serve `<uuid>/index.html`; 404 → optional `404.html`.
4. Stream the object with correct `Content-Type`, `ETag`/`If-None-Match` (304), `Cache-Control`, and
   security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).
5. Private/shared sites require a valid per-site HMAC access token (cookie), else redirect to the
   dashboard `/access` handshake. Public responses are edge-cached (`caches.default`); per-request
   traffic is upserted to `project_traffic`.
6. R2 access over the S3 API (`aws4fetch`) — the same code path targets MinIO locally.

Deployed with `wrangler` (see `apps/site-server/wrangler.toml`). A single Worker serves all
projects. Secrets `PREVIEWS_ACCESS_SECRET`/`PREVIEWS_PURGE_TOKEN` mirror the dashboard's
`SITE_ACCESS_SECRET`/`SITE_SERVER_PURGE_TOKEN`.

**Security hardening:** normalize/validate the path (reject `..` traversal), ensure the resolved
object stays under the `<uuid>/` prefix, never serve outside the bucket, no `exec`/`eval`, no
logging of sensitive URL data.

## 6. Component 2 — `dashboard` (control plane)

A **Next.js app** at `apps/dashboard` handling both frontend (UI) and backend (API routes /
route handlers), deployed as a container on **Railway** at the fixed host
`previews.hostleaf.cloud`. Built from `apps/dashboard/Dockerfile` (Node, `next build` standalone
output).

Features:

- **Auth/SSO**: gate behind internal auth so only employees can create projects.
- **Create project** → mint UUID, create Postgres row (`id`, `name`, `owner`, `created_at`),
  create empty GCS prefix.
- **Upload**: drag-and-drop single file, multiple files, or a `.zip` expanded into the prefix.
  Enforce allowed types (html/css/js/img/fonts/json/svg), max size, file count.
- **List / open / delete** projects; deleting removes the GCS prefix.
- Metadata store: Neon Postgres (`DATABASE_URL`, pooled connection).
- Uploads go **directly to R2** from the browser via presigned PUT URLs the dashboard issues after
  validating path/type/size; server-side ops (rename/delete/editor saves) use R2 with API creds.

This is "one managed service you own" — not arbitrary user server hosting.

## 7. Request lifecycle (end to end)

1. PM logs into `previews.hostleaf.cloud`, clicks "New project" → gets `7f3e…uuid`.
2. Drags in `index.html` + `assets/` (or a zip; expanded in the browser) → the dashboard issues
   presigned URLs and the files PUT directly to `s3://previews/7f3e…/…`.
3. App shows `https://7f3e….previews.hostleaf.cloud`.
4. Colleague opens it → Cloudflare → `site-server` Worker → streams from R2 → renders.
   Multi-page works because relative links resolve to other objects under the same prefix.

## 8. Security considerations

- **Origin isolation**: each project on its own UUID subdomain — uploaded JS can't read another
  project's storage/DOM.
- **Cookie scope**: do NOT set cookies scoped to `.hostleaf.cloud` from hosted sites; keep the
  `dashboard` session cookie host-only on `previews.hostleaf.cloud`.
- **Internal-only**: served on the private LB, not exposed to the internet — limits stored-XSS
  blast radius.
- **Upload validation**: type/size/count limits, path-traversal protection, presigned URLs pin
  content-type and length so a client can't smuggle a different type or oversize body.
- No secrets in repo; R2 via API tokens, Neon via connection string, Worker secrets via
  `wrangler secret` / Railway env — never committed.

## 9. Rollout phases

1. **`apps/site-server`** (Cloudflare Worker): deploy with `wrangler` on the route
   `*.previews.hostleaf.cloud/*`; create the R2 bucket + KV namespace; set secrets. Validate by
   seeding a test prefix and hitting `test.previews.hostleaf.cloud`.
2. **`apps/dashboard`** (Railway): Next.js UI + API + presigned uploads + Neon schema; wire auth;
   attach the custom domain `previews.hostleaf.cloud`.
3. **Cloudflare/DNS**: wildcard `*.previews` → Worker; apex `previews` → Railway; R2 + KV provisioned.
4. **Pilot** with the PM/design team; add TTL/quotas/cleanup as needed.

## 10. Open questions

- **Auth provider**: email/password is in place (Better Auth); add OIDC SSO later?
- **Retention/quotas**: auto-expire sites after N days? per-project size cap?
- **R2/KV provisioning**: manage the R2 bucket, KV namespace, and tokens by hand or via IaC?
