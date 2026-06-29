import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyAccessToken } from '../access';

// Mint a token EXACTLY the way the dashboard does
// (apps/dashboard/src/server/auth/site-access.ts) so this test locks the wire
// format: any drift between signer and verifier fails here.
function mintToken(secret: string, projectId: string, email: string, expiry: number): string {
  const payload = { p: projectId, s: email, e: expiry };
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

const SECRET = 'dev-site-access-secret-min-32-characters-long';
const future = () => Math.floor(Date.now() / 1000) + 600;
const past = () => Math.floor(Date.now() / 1000) - 1;

describe('verifyAccessToken', () => {
  it('accepts a valid dashboard-minted token', async () => {
    const token = mintToken(SECRET, 'proj_abc', 'a@example.com', future());
    expect(await verifyAccessToken(SECRET, token, 'proj_abc')).toBe('a@example.com');
  });

  it('rejects a token for a different project', async () => {
    const token = mintToken(SECRET, 'proj_abc', 'a@example.com', future());
    expect(await verifyAccessToken(SECRET, token, 'proj_other')).toBeNull();
  });

  it('rejects an expired token', async () => {
    const token = mintToken(SECRET, 'proj_abc', 'a@example.com', past());
    expect(await verifyAccessToken(SECRET, token, 'proj_abc')).toBeNull();
  });

  it('rejects a token signed with the wrong secret', async () => {
    const token = mintToken(
      'the-wrong-secret-also-32-chars-long!!',
      'proj_abc',
      'a@e.com',
      future()
    );
    expect(await verifyAccessToken(SECRET, token, 'proj_abc')).toBeNull();
  });

  it('rejects a tampered signature', async () => {
    const token = mintToken(SECRET, 'proj_abc', 'a@example.com', future());
    const tampered = `${token.split('.')[0]}.AAAA`;
    expect(await verifyAccessToken(SECRET, tampered, 'proj_abc')).toBeNull();
  });

  it('rejects empty/malformed input', async () => {
    expect(await verifyAccessToken(SECRET, '', 'proj_abc')).toBeNull();
    expect(await verifyAccessToken(SECRET, 'no-dot', 'proj_abc')).toBeNull();
    expect(await verifyAccessToken(undefined, 'x.y', 'proj_abc')).toBeNull();
  });
});
