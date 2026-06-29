# Implementation Plan: Previews — Internal Static Site Hosting

> A simple, internal Vercel/GitHub-Pages alternative ("Previews"). PMs and designers upload static
> HTML (single or multiple files) and get a shareable URL
> `https://<uuid>.previews.hostleaf.cloud` that renders their site.

## 1. Goal & constraints

- Internal users create a "project", upload one or many static files, and get a URL
  `https://<uuid>.previews.hostleaf.cloud` that renders their site.
- **Internal-only** access (served via `internal-ingress-nginx`, reachable on VPC/VPN).
- **Static files only** — no per-project server runtimes. The only long-lived backend is the platform itself.
- Serving layer is a **custom Go service** streaming from GCS.
- Control plane is a **Next.js app** (frontend + backend/API routes).
- Codebase is a **pnpm monorepo** with both apps under `apps/`.
- Fits the existing GitOps model (ArgoCD + Helm + GitLab CI), no new infra primitives.

### Repository layout (pnpm monorepo)

```
.
├── pnpm-workspace.yaml
├── package.json                 # root: shared scripts, dev tooling
├── apps/
│   ├── dashboard/               # Next.js (frontend + backend/API routes) — control plane
│   │   ├── package.json
│   │   └── Dockerfile
│   └── site-server/             # Go service — serves hosted static sites from GCS
│       ├── go.mod
│       ├── main.go
│       └── Dockerfile
└── packages/                    # (optional) shared TS config, types, ui
```

`pnpm-workspace.yaml` includes `apps/*` (and `packages/*`). The Go app lives in the same repo for
single-source-of-truth and unified CI, but is built with the Go toolchain (not pnpm).

## 3. Architecture

```
Browser (on VPN)
   │  https://<uuid>.previews.hostleaf.cloud
   ▼
internal-ingress-nginx  ── wildcard Ingress + wildcard TLS cert
   │  (single Ingress: host "*.previews.hostleaf.cloud")
   ▼
apps/site-server (Go, stateless Deployment, Workload Identity)
   │  Host header → uuid → GCS object stream
   ▼
GCS bucket  gs://previews/<uuid>/<path>
   ▲  writes (create project, upload, delete)
   │
apps/dashboard (Next.js frontend + API routes, SSO-gated)  ── metadata in Postgres
```

Everything that scales per-project lives in **GCS object prefixes**, not Kubernetes. The
K8s/DNS/cert resources are provisioned **once**; adding a project never touches the cluster.

## 5. Component 1 — `site-server` (serving layer)

A small stateless Go service at `apps/site-server` (one Deployment + HPA, no PVC):

1. Read `Host` header → take the first label as `uuid`.
2. Map request path → GCS object `gs://previews/<uuid>/<path>`.
3. Directory/empty path → serve `<uuid>/index.html`; 404 → optional `404.html`; optional SPA fallback.
4. Stream the object with correct `Content-Type` (by extension), `ETag`/`Cache-Control`, and
   security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).
5. GCS access via Workload Identity (ambient credentials).

Built from `apps/site-server/Dockerfile` (Go toolchain, multi-stage → distroless/static image) and
deployed via a new Helm chart under `helm-charts/frontend-services/previews-site-server/`
plus an ArgoCD Application, following the `cpg-control-panel` layout. A single service serves all
projects.

**Security hardening:** normalize/validate the path (reject `..` traversal), ensure the resolved
object stays under the `<uuid>/` prefix, never serve outside the bucket, no `exec`/`eval`, no
logging of sensitive URL data.

## 6. Component 2 — `dashboard` (control plane)

A **Next.js app** at `apps/dashboard` handling both frontend (UI) and backend (API routes /
route handlers), deployed like the existing `frontend-services`, behind `internal-ingress-nginx`
at a fixed host such as `previews.hostleaf.cloud`. Built from `apps/dashboard/Dockerfile`
(Node, `next build` standalone output).

Features:

- **Auth/SSO**: gate behind internal auth so only employees can create projects.
- **Create project** → mint UUID, create Postgres row (`id`, `name`, `owner`, `created_at`),
  create empty GCS prefix.
- **Upload**: drag-and-drop single file, multiple files, or a `.zip` expanded into the prefix.
  Enforce allowed types (html/css/js/img/fonts/json/svg), max size, file count.
- **List / open / delete** projects; deleting removes the GCS prefix.
- Metadata store: reuse existing Postgres in infra.
- GCS writes happen server-side from Next.js API routes via Workload Identity (no keys in the browser).

This is "one managed service you own" — not arbitrary user server hosting.

## 7. Request lifecycle (end to end)

1. PM logs into `previews.hostleaf.cloud`, clicks "New project" → gets `7f3e…uuid`.
2. Drags in `index.html` + `assets/` (or a zip) → `dashboard` API route writes to
   `gs://previews/7f3e…/…`.
3. App shows `https://7f3e….previews.hostleaf.cloud`.
4. Colleague (on VPN) opens it → internal LB → `site-server` → streams from GCS → renders.
   Multi-page works because relative links resolve to other objects under the same prefix.

## 8. Security considerations

- **Origin isolation**: each project on its own UUID subdomain — uploaded JS can't read another
  project's storage/DOM.
- **Cookie scope**: do NOT set cookies scoped to `.hostleaf.cloud` from hosted sites; keep the
  `dashboard` session cookie host-only on `previews.hostleaf.cloud`.
- **Internal-only**: served on the private LB, not exposed to the internet — limits stored-XSS
  blast radius.
- **Upload validation**: type/size/count limits, path-traversal protection, zip-bomb guard.
- No secrets in repo; GCS via Workload Identity; Postgres creds via Vault/external-secrets.

## 9. Rollout phases

0. **Monorepo bootstrap**: init pnpm workspace (`pnpm-workspace.yaml`, root `package.json`),
   scaffold `apps/dashboard` (Next.js) and `apps/site-server` (Go), add per-app Dockerfiles.
2. **`apps/site-server`**: Go service + Helm chart + ArgoCD app + GitLab CI build (mirror
   `cpg-control-panel` `01-build.yaml` / `02-deploy.yaml` + the `HELM_VALUE_REPO` image-tag
   trigger). Validate by placing files in a test prefix and hitting
   `test.previews.hostleaf.cloud`.
3. **`apps/dashboard`**: Next.js UI + API routes + Postgres schema; wire SSO; deploy behind
   internal ingress.
4. **Pilot** with the PM/design team; add TTL/quotas/cleanup as needed.

## 10. Open questions

- **SSO provider**: which internal IdP should `dashboard` use?
- **Retention/quotas**: auto-expire sites after N days? per-project size cap?
- **GCS bucket provisioning**: is there an IaC repo for GCP buckets/SAs, or are they created manually?
