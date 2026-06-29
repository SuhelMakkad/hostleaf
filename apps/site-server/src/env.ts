/**
 * Bindings and configuration available to the Worker. Vars/secrets are declared
 * in wrangler.toml (non-secret) or set with `wrangler secret put` (secret) and
 * arrive as strings; the KV namespace is a binding object.
 */
export interface Env {
  /** Subdomain → project resolver cache. */
  RESOLVER_CACHE?: KVNamespace;

  /** Neon connection string (HTTP serverless driver). */
  DATABASE_URL: string;

  /** S3-compatible store: R2 in prod, MinIO locally. Path-style addressing. */
  STORAGE_ENDPOINT: string;
  STORAGE_BUCKET: string;
  STORAGE_ACCESS_KEY_ID: string;
  STORAGE_SECRET_ACCESS_KEY: string;
  STORAGE_REGION?: string;

  /** When set, accepted hosts are constrained to `<label>.<PREVIEWS_DOMAIN>`. */
  PREVIEWS_DOMAIN?: string;

  /** HMAC secret verifying per-site access tokens. Empty disables enforcement. */
  PREVIEWS_ACCESS_SECRET?: string;
  /** Dashboard origin unauthenticated viewers are bounced to for the handshake. */
  PREVIEWS_DASHBOARD_URL?: string;
  /** Bearer token guarding the cache-purge endpoint. Empty disables the route. */
  PREVIEWS_PURGE_TOKEN?: string;
}
