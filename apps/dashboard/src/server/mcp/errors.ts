import 'server-only';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TRPCError } from '@trpc/server';
import { featureGateCauseOf } from '@/lib/feature-gate';
import { UploadError } from '@/lib/storage';

const GENERIC_MESSAGE = 'An unexpected error occurred. Please try again.';

/**
 * Translate a thrown feature-layer error into an MCP tool error result. Business
 * failures (forbidden, not-found, billing gates, bad input) surface their
 * user-safe message so the agent can adapt; anything unexpected (e.g. a raw
 * Drizzle/SQL error) is logged and redacted, mirroring the tRPC errorFormatter in
 * src/server/trpc/init.ts so SQL text never leaks to a caller.
 *
 * Auth failures are NOT handled here — those are raised before the tool runs and
 * become a 401 (see src/server/mcp/auth.ts).
 */
export function toMcpError(err: unknown): CallToolResult {
  // TRPCError covers both plain feature errors and FeatureGateError (a subclass).
  if (err instanceof TRPCError) {
    if (err.code === 'INTERNAL_SERVER_ERROR') {
      console.error('[mcp] internal error', err);
      return errorResult(GENERIC_MESSAGE);
    }
    // Surface the structured gate cause so an agent can reason about the upgrade
    // requirement, not just read the prose message.
    const gate = featureGateCauseOf(err.cause);
    return errorResult(err.message, gate ? { featureGate: gate } : undefined);
  }

  // Storage rejections (path/extension/size) carry user-safe text by design.
  if (err instanceof UploadError) {
    return errorResult(err.message);
  }

  console.error('[mcp] internal error', err);
  return errorResult(GENERIC_MESSAGE);
}

function errorResult(text: string, structured?: Record<string, unknown>): CallToolResult {
  return {
    isError: true,
    content: [{ type: 'text', text }],
    ...(structured ? { structuredContent: structured } : {}),
  };
}
