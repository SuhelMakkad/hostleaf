import { metadataCorsOptionsRequestHandler, protectedResourceHandler } from 'mcp-handler';
import { env } from '@/utils/env';

export const runtime = 'nodejs';

/**
 * OAuth 2.0 Protected Resource Metadata (RFC 9728). Tells MCP clients which
 * authorization server (AuthKit) issues tokens for this resource and what the
 * resource identifier is. The MCP route's 401 `WWW-Authenticate` header points
 * clients here.
 */
const domain = env.WORKOS_AUTHKIT_DOMAIN;
const resource = env.MCP_SERVER_URL;

const handler =
  domain && resource
    ? protectedResourceHandler({ authServerUrls: [domain], resourceUrl: resource })
    : () =>
        Response.json(
          { error: 'MCP is not configured (set WORKOS_AUTHKIT_DOMAIN and MCP_SERVER_URL).' },
          { status: 503 }
        );

const corsHandler = metadataCorsOptionsRequestHandler();

export { handler as GET, corsHandler as OPTIONS };
