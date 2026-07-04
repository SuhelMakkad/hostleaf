// Per-site access token verification. Byte-compatible with the dashboard's
// minting code (apps/dashboard/src/server/auth/site-access.ts):
//
//   token = base64url(JSON {p,s,e}) + "." + base64url(HMAC_SHA256(secret, body))
//
// The dashboard signs (after authenticating the viewer); the Worker only
// verifies, using Web Crypto so it runs on the Workers runtime.

/** Host-only cookie holding a viewer's token. Matches the dashboard constant. */
export const ACCESS_COOKIE_NAME = '__preview_access';

/** Cookie lifetime, in step with the dashboard's token TTL. */
export const ACCESS_COOKIE_MAX_AGE = 15 * 60; // seconds

interface AccessClaims {
  /** project id the token grants access to */
  p: string;
  /** subject — the granted viewer's email */
  s: string;
  /** expiry, unix seconds */
  e: number;
}

const encoder = new TextEncoder();

/**
 * Verify a per-site access token: its HMAC signature, that it has not expired,
 * and that it grants access to `expectedProjectId`. Returns the subject (granted
 * email) on success, or null when the token is missing/invalid/expired.
 */
// TEMP DEBUG (remove once the share-access 403 is root-caused): a short,
// non-reversible fingerprint so dashboard/Worker logs can be compared to see
// whether they're signing/verifying with the same HOSTLEAF_ACCESS_SECRET
// without printing the secret itself.
export async function secretFingerprint(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return [...new Uint8Array(digest).slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyAccessToken(
  secret: string | undefined,
  token: string | null | undefined,
  expectedProjectId: string
): Promise<string | null> {
  if (!secret || !token) {
    console.log('[access-debug] verify: missing', { hasSecret: !!secret, hasToken: !!token });
    return null;
  }
  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) {
    console.log('[access-debug] verify: malformed token (no "." separator)');
    return null;
  }
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  let sigBytes: Uint8Array;
  try {
    sigBytes = base64urlDecode(sig);
  } catch {
    console.log('[access-debug] verify: signature is not valid base64url');
    return null;
  }

  // Decode claims up front for debug visibility. They're untrusted until the
  // signature check below passes, so they're only used for logging here.
  let claims: AccessClaims | null = null;
  try {
    claims = JSON.parse(new TextDecoder().decode(base64urlDecode(body))) as AccessClaims;
  } catch {
    console.log('[access-debug] verify: claims body did not parse as JSON');
  }

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  // subtle.verify is constant-time over the MAC comparison.
  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, encoder.encode(body));
  console.log('[access-debug] verify: signature check', {
    valid,
    workerSecretFingerprint: await secretFingerprint(secret),
    claimsProjectId: claims?.p,
    expectedProjectId,
    claimsExpiry: claims?.e,
    nowUnix: Math.floor(Date.now() / 1000),
  });
  if (!valid) return null;

  if (!claims) return null;
  if (claims.p !== expectedProjectId) {
    console.log('[access-debug] verify: project id mismatch', {
      claimsProjectId: claims.p,
      expectedProjectId,
    });
    return null;
  }
  if (!(claims.e > 0) || Math.floor(Date.now() / 1000) >= claims.e) {
    console.log('[access-debug] verify: token expired', {
      claimsExpiry: claims.e,
      nowUnix: Math.floor(Date.now() / 1000),
    });
    return null;
  }
  return claims.s ?? '';
}

/** Read the access token from a request's Cookie header, if present. */
export function accessCookie(request: Request): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === ACCESS_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}

/** Decode an unpadded base64url string into bytes. */
function base64urlDecode(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
