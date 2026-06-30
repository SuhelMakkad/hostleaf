import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { withMcpAuth } from 'mcp-handler';
import { authContextFromBearer } from '@/server/mcp/auth';
import { mcpHandler } from '@/server/mcp/server';
import { env } from '@/utils/env';

// Tool handlers reach the feature layer (S3 client, Postgres, server-only
// modules), so this route must run on Node, never the edge runtime.
export const runtime = 'nodejs';

/**
 * MCP endpoint for AI agents. AuthKit is the OAuth 2.1 Authorization Server; this
 * route is the Resource Server. `withMcpAuth` validates the bearer token via
 * `verifyToken`, threads the resolved {@link McpAuthContext} into tool handlers
 * as `extra.authInfo.extra`, and returns a 401 with the right `WWW-Authenticate`
 * challenge (pointing at the protected-resource metadata) when auth fails.
 *
 * Mounted at `/api/[transport]` → the streamable-HTTP endpoint is `/api/mcp`.
 */
const verifyToken = async (_req: Request, bearerToken?: string): Promise<AuthInfo | undefined> => {
  if (!bearerToken) return undefined;
  try {
    const ctx = await authContextFromBearer(bearerToken);
    return {
      token: bearerToken,
      // AuthKit issues scopes (openid/profile/email/…); we don't gate on them —
      // authorization is enforced per-project in the feature layer.
      scopes: [],
      clientId: ctx.actor.id,
      extra: ctx,
    };
  } catch {
    // Any verification failure (invalid/expired token, suspended user, or MCP not
    // configured) → undefined, which withMcpAuth turns into a 401.
    return undefined;
  }
};

// NOTE: deliberately omit `resourceUrl` here. mcp-handler builds the 401
// `resource_metadata` URL as `resourceUrl + resourceMetadataPath`; passing the
// full MCP URL (…/api/mcp) would point clients at `…/api/mcp/.well-known/…`,
// which we don't serve. Leaving it unset falls back to the request's public
// origin → `…/.well-known/oauth-protected-resource`, the route we do serve. The
// metadata's own `resource` field (and thus the token audience) is still pinned
// to MCP_SERVER_URL by `protectedResourceHandler`.
const handler = withMcpAuth(mcpHandler, verifyToken, {
  required: true,
  resourceMetadataPath: '/.well-known/oauth-protected-resource',
  ...(env.MCP_SERVER_URL ? { resourceUrl: env.MCP_SERVER_URL } : {}),
});

export { handler as GET, handler as POST, handler as DELETE };
