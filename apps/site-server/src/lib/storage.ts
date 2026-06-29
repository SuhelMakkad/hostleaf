import { AwsClient } from 'aws4fetch';
import type { Env } from '../env';

// Reads hosted objects from the S3-compatible store (R2 in prod, MinIO locally)
// over the S3 API, signed with aws4fetch. Using the S3 API rather than an R2
// binding keeps a single code path for both back-ends — R2 egress is free either
// way. Path-style addressing: <endpoint>/<bucket>/<key>.

let client: AwsClient | null = null;

function aws(env: Env): AwsClient {
  return (client ??= new AwsClient({
    accessKeyId: env.STORAGE_ACCESS_KEY_ID,
    secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
    region: env.STORAGE_REGION || 'auto',
    service: 's3',
  }));
}

function objectUrl(env: Env, key: string): string {
  const base = env.STORAGE_ENDPOINT.replace(/\/+$/, '');
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return `${base}/${env.STORAGE_BUCKET}/${encodedKey}`;
}

export interface GetOptions {
  method: 'GET' | 'HEAD';
  /** Forwarded so the store can answer a conditional request with 304. */
  ifNoneMatch?: string;
  /** Forwarded so the store can answer a byte-range request with 206/416. */
  range?: string;
  /** Forwarded alongside `range` so the store can validate the range condition. */
  ifRange?: string;
}

/**
 * Fetch an object from the store. Returns the raw store Response (200 with body,
 * 206 for a satisfied byte range, 304 when If-None-Match matches, 416 for an
 * unsatisfiable range, etc.), or null when the object does not exist
 * (404 / NoSuchKey). Throws on any other store error.
 */
export async function getObject(env: Env, key: string, opts: GetOptions): Promise<Response | null> {
  const headers = new Headers();
  if (opts.ifNoneMatch) headers.set('if-none-match', opts.ifNoneMatch);
  if (opts.range) headers.set('range', opts.range);
  if (opts.ifRange) headers.set('if-range', opts.ifRange);

  const res = await aws(env).fetch(objectUrl(env, key), { method: opts.method, headers });

  if (res.status === 404) {
    // Drain the body so the connection can be reused.
    await res.body?.cancel();
    return null;
  }
  if (res.status >= 500) {
    await res.body?.cancel();
    throw new Error(`store error ${res.status} for ${key}`);
  }
  return res;
}
