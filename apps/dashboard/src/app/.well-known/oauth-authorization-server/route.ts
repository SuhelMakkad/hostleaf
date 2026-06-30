import { metadataCorsOptionsRequestHandler } from 'mcp-handler';
import { env } from '@/utils/env';

export const runtime = 'nodejs';

/**
 * Compatibility shim: older MCP clients look for OAuth Authorization Server
 * metadata at the resource origin instead of following Protected Resource
 * Metadata to AuthKit. Proxy AuthKit's document so those clients can still
 * discover the authorize/token/jwks endpoints.
 */
export async function GET() {
  const domain = env.WORKOS_AUTHKIT_DOMAIN;
  if (!domain) {
    return Response.json(
      { error: 'MCP is not configured (set WORKOS_AUTHKIT_DOMAIN).' },
      { status: 503 }
    );
  }
  let upstream: Response;
  try {
    upstream = await fetch(`${domain}/.well-known/oauth-authorization-server`, {
      headers: { accept: 'application/json' },
    });
  } catch {
    return Response.json({ error: 'AuthKit metadata is unreachable.' }, { status: 502 });
  }
  if (!upstream.ok) {
    return Response.json({ error: 'AuthKit metadata is unavailable.' }, { status: 502 });
  }
  return Response.json(await upstream.json(), {
    headers: { 'access-control-allow-origin': '*' },
  });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
