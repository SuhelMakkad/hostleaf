// Host/path mapping, ported 1:1 from the Go site-server (object.go) so behavior
// is unchanged: subdomain extraction, traversal-safe object keys, index.html
// fallback, and extension→content-type lookup.

const DEFAULT_INDEX = 'index.html';

/**
 * Extract the leading subdomain label from a host. When `domain` is non-empty,
 * `host` must end with `.<domain>`; otherwise any host's first label is accepted
 * (useful locally, e.g. `<id>.localhost`). The host should already be port-free
 * (URL.hostname), but a stray port is tolerated.
 */
export function subdomainLabel(domain: string | undefined, host: string): string | null {
  let h = host;
  const colon = h.lastIndexOf(':');
  if (colon >= 0) h = h.slice(0, colon);
  h = h.replace(/\.$/, '').toLowerCase();
  if (h === '') return null;
  if (domain && !h.endsWith(`.${domain}`)) return null;
  const dot = h.indexOf('.');
  const label = dot === -1 ? '' : h.slice(0, dot);
  if (!label) return null;
  return label;
}

/**
 * Map a request path to an object key under the project id prefix, rejecting
 * traversal and ensuring the result stays within `<id>/`. Returns null when the
 * path can't be safely resolved.
 */
export function objectPath(id: string, urlPath: string): string | null {
  const clean = cleanPath('/' + urlPath.replace(/^\/+/, ''));
  if (clean.includes('..')) return null; // defense-in-depth; cleanPath removes these
  let rel = clean.replace(/^\/+/, '');
  if (rel === '' || rel.endsWith('/')) {
    rel = rel + DEFAULT_INDEX;
  }
  const obj = `${id}/${rel}`;
  if (!obj.startsWith(`${id}/`)) return null;
  return obj;
}

/** Minimal equivalent of Go's path.Clean for forward-slash paths. */
function cleanPath(p: string): string {
  const isAbs = p.startsWith('/');
  const segments = p.split('/');
  const out: string[] = [];
  for (const seg of segments) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop();
      else if (!isAbs) out.push('..');
      // for absolute paths a leading ".." is dropped (can't go above root)
    } else {
      out.push(seg);
    }
  }
  const cleaned = (isAbs ? '/' : '') + out.join('/');
  return cleaned === '' ? '.' : cleaned;
}

const CONTENT_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  cjs: 'text/javascript; charset=utf-8',
  map: 'application/json; charset=utf-8',
  json: 'application/json; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  webmanifest: 'application/manifest+json; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
  bmp: 'image/bmp',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  pdf: 'application/pdf',
};

/** Content-type for a key by extension, or null when unknown. */
export function contentTypeFor(key: string): string | null {
  const dot = key.lastIndexOf('.');
  if (dot === -1) return null;
  const ext = key.slice(dot + 1).toLowerCase();
  return CONTENT_TYPES[ext] ?? null;
}

/** Sanitize a post-handshake redirect target to a same-host absolute path. */
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/';
  return next;
}
