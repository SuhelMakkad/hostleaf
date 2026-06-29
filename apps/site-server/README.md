# site-server

A small, production-grade Go service that streams hosted static sites from
Google Cloud Storage. Each project is served from its own subdomain:

```
https://<subdomain>.previews.hostleaf.cloud/<path>  ->  gs://<bucket>/<id>/<path>
```

The Host header's first label is the project's user-chosen **subdomain**, which
is decoupled from the immutable project **id** (the GCS prefix) so it can be
renamed. The subdomain is resolved to an id against the metadata Postgres and
cached in memory; objects are then streamed from GCS.

See the monorepo [`README`](../../README.md) for how this fits with the
dashboard and local dev infra.

## Project structure

The service follows the platform's `cmd/` + `internal/` layout (mirroring
`shopping-adtech`): a thin entrypoint under `cmd/` wires together focused,
independently testable packages under `internal/`.

```
site-server/
├── cmd/
│   └── site-server/        # entrypoint: load config, wire deps, graceful shutdown
│       └── main.go
├── internal/
│   ├── config/             # env -> validated Config (single source of truth)
│   ├── telemetry/          # structured JSON logging via log/slog
│   ├── resolver/           # subdomain -> project id, cached against Postgres
│   ├── storage/            # object-store abstraction (GCS adapter behind a Store interface)
│   └── server/             # HTTP layer: routing, handlers, middleware, purge endpoint
├── Dockerfile              # multi-stage build -> distroless nonroot image
├── Makefile                # fmt / vet / lint / test / build helpers
├── .golangci.yml           # linter configuration
└── .env.example            # documented configuration
```

### Design notes

- **Dependency injection via interfaces.** `server` depends on the `Resolver`
  and `storage.Store` interfaces rather than concrete GCS/Postgres types, so the
  HTTP handlers are fully unit-tested with in-memory fakes (no cloud or DB
  needed).
- **Centralized, validated config.** All environment access lives in
  `internal/config`; `Load()` applies defaults and returns a descriptive error
  for missing/invalid values instead of failing deep in the call stack.
- **Structured logging.** `internal/telemetry` installs a JSON `slog` handler
  with renamed `message`/`timestamp` keys and an `app` label, matching the
  platform log pipeline.
- **Graceful shutdown.** The entrypoint listens for `SIGINT`/`SIGTERM` and
  drains in-flight requests within `PREVIEWS_SHUTDOWN_TIMEOUT`.
- **Defense in depth.** Request paths are cleaned and constrained to the
  project prefix (no traversal), security headers are set on every response, the
  purge endpoint uses a constant-time bearer-token check, and the server sets a
  `ReadHeaderTimeout`.

## Configuration

All configuration is via environment variables — see [`.env.example`](.env.example)
for the full list, defaults, and descriptions. `PREVIEWS_BUCKET` and
`DATABASE_URL` are required; everything else has a sensible default.

## Endpoints

| Method     | Path                     | Purpose                                                            |
|------------|--------------------------|--------------------------------------------------------------------|
| GET / HEAD | `/*`                     | Serve the hosted site for the requesting subdomain.                |
| GET        | `/healthz`               | Liveness/readiness probe (`200 ok`).                               |
| POST       | `/internal/cache/purge`  | Invalidate cached subdomains (bearer-token auth; only if enabled). |

## Local development

From the monorepo root:

```bash
pnpm infra:up          # Postgres + GCS emulator
pnpm db:migrate
pnpm seed:gcs          # sample site at http://test.localhost:8080
pnpm site-server:dev   # runs ./cmd/site-server against the emulator
```

## Common tasks

```bash
make help          # list targets
make run           # run locally (expects env to be set)
make test          # unit tests with the race detector
make test-cover    # tests + coverage summary
make check         # fmt-check + vet + lint + test (CI gate)
make build         # build ./bin/site-server
make lint-install  # install golangci-lint into ./bin
```
