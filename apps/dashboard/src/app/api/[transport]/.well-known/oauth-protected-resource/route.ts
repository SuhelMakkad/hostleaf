import { metadataCorsOptionsRequestHandler, protectedResourceHandler } from 'mcp-handler';
import { env } from '@/utils/env';

export const runtime = 'nodejs';

/**
 * Protected Resource Metadata served at the resource-scoped path
 * (`/api/<transport>/.well-known/oauth-protected-resource`). mcp-handler builds
 * the 401 `resource_metadata` URL as `resourceUrl + /.well-known/...` when
 * `resourceUrl` is set on `withMcpAuth`, which points here; the root copy at
 * `/.well-known/oauth-protected-resource` covers the unset case. Both return the
 * same document, so OAuth discovery works regardless of that setting.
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
