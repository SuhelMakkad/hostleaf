import 'server-only';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { TRPCError } from '@trpc/server';
import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { isLabelColor, LABEL_COLORS } from '@/constants/label';
import { MAX_FILE_BYTES } from '@/lib/storage';
import {
  assignLabel,
  createLabel,
  deleteLabel,
  listLabels,
  unassignLabel,
} from '@/server/features/labels';
import {
  addProjectShare,
  checkSubdomain,
  createProject,
  createProjectUploadUrls,
  deleteProject,
  deleteProjectFile,
  getProjectById,
  listAccessRequests,
  listProjectFiles,
  listProjects,
  listProjectShares,
  purgeProjectUploads,
  readProjectFile,
  rejectAccessRequest,
  removeProjectShare,
  renameProjectFile,
  saveProjectFile,
  setProjectVisibility,
  updateEmoji,
  updateSubdomain,
  uploadProjectFile,
} from '@/server/features/projects';
import {
  accessRequestStatusSchema,
  emojiSchema,
  fileContentSchema,
  filePathSchema,
  optionalSubdomainSchema,
  presignFilesSchema,
  projectIdSchema,
  projectNameSchema,
  purgePathsSchema,
  shareEmailSchema,
  subdomainSchema,
  visibilitySchema,
} from '@/server/features/projects/schemas';
import { labelErrorMessage, normalizeLabelName, validateLabelName } from '@/utils/label';
import { siteUrl } from '@/utils/site-url';
import type { McpAuthContext } from './auth';
import { toMcpError } from './errors';

/**
 * The MCP tool surface. Every tool is a thin adapter over the same feature-layer
 * functions the tRPC project router calls — it reads the authenticated agent's
 * `actor` + `limits` (resolved in src/server/mcp/auth.ts and threaded through
 * `withMcpAuth` into `extra.authInfo.extra`), validates input with the shared
 * zod schemas in features/projects/schemas.ts, and delegates. Ownership and
 * billing gates therefore behave identically to the human dashboard.
 */

/** Read the agent's auth context off the request, or reject (withMcpAuth makes
 * this present, so a miss means a misconfigured pipeline). */
function ctxOf(extra: { authInfo?: { extra?: unknown } }): McpAuthContext {
  const ctx = extra.authInfo?.extra as McpAuthContext | undefined;
  if (!ctx) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'Not authenticated.' });
  return ctx;
}

/** Serialize a successful result as MCP text content (pretty JSON). */
function ok(data: unknown): CallToolResult {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  return { content: [{ type: 'text', text }] };
}

/** Attach the public hosted `url` to a project so agents don't have to assemble
 * `<subdomain>.<host>` themselves. */
function withSiteUrl<T extends { subdomain: string }>(project: T): T & { url: string } {
  return { ...project, url: siteUrl(project.subdomain) };
}

// Upload content is a string (UTF-8 or base64); cap generously above the byte
// ceiling since base64 inflates ~33% — the decoded-byte gates are authoritative.
const uploadContentSchema = z.string().max(MAX_FILE_BYTES * 2);

// Label input schemas mirror the tRPC label router so the MCP surface enforces
// the same normalization, length, and palette rules the dashboard does.
const labelNameSchema = z
  .string()
  .transform(normalizeLabelName)
  .superRefine((value, ctx) => {
    const error = validateLabelName(value);
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: labelErrorMessage(error) });
  });

const labelColorSchema = z
  .string()
  .refine(isLabelColor, { message: `Color must be one of: ${LABEL_COLORS.join(', ')}.` });

const labelIdSchema = z.string().min(1);

export const mcpHandler = createMcpHandler(
  (server) => {
    // --- Projects -------------------------------------------------------------

    server.registerTool(
      'list_projects',
      {
        title: 'List projects',
        description:
          'List the projects you own, optionally filtered by search text or label id. ' +
          'Each project includes its public hosted `url`.',
        inputSchema: {
          search: z.string().optional(),
          label: z.string().optional(),
        },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          const result = await listProjects({
            search: input.search,
            label: input.label,
            requester: { id: actor.id, email: actor.email },
          });
          return ok({ items: result.items.map(withSiteUrl) });
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'get_project',
      {
        title: 'Get project',
        description:
          'Fetch a single project (with its labels and public hosted `url`) by id. ' +
          'Returns null if not found.',
        inputSchema: { id: projectIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          const project = await getProjectById({ id: input.id, actor });
          return ok(project ? withSiteUrl(project) : null);
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'check_subdomain',
      {
        title: 'Check subdomain availability',
        description: 'Check whether a subdomain is valid and free before creating/renaming.',
        inputSchema: { subdomain: z.string() },
      },
      async (input, extra) => {
        try {
          ctxOf(extra);
          return ok(await checkSubdomain({ subdomain: input.subdomain }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'create_project',
      {
        title: 'Create project',
        description:
          'Create a new project owned by you. A custom subdomain requires a paid plan; ' +
          'otherwise the project gets an auto-generated URL. ' +
          'The response includes the public hosted `url` where the site is served. ' +
          "If the user doesn't specify an emoji, pick a single fitting one yourself from the " +
          "project's name/purpose and pass it as `emoji` — unless the user explicitly asks for " +
          'no emoji, in which case omit it.',
        inputSchema: {
          name: projectNameSchema,
          subdomain: optionalSubdomainSchema,
          emoji: emojiSchema
            .optional()
            .describe(
              'Emoji icon for the project. If the user gave one, use it. If they did not, ' +
                'choose a single relevant emoji yourself. Omit only if the user explicitly ' +
                'asked for no emoji.'
            ),
        },
      },
      async (input, extra) => {
        try {
          const { actor, limits } = ctxOf(extra);
          // Free plans can't choose a subdomain — drop it so they get the auto id;
          // the feature-layer gate is the authoritative backstop.
          const project = await createProject({
            name: input.name,
            subdomain: limits.canChooseSubdomain ? input.subdomain : undefined,
            owner: actor.email,
            emoji: input.emoji,
            limits,
          });
          return ok(withSiteUrl(project));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'update_subdomain',
      {
        title: 'Rename subdomain',
        description: "Change a project's public subdomain (paid plans only).",
        inputSchema: { id: projectIdSchema, subdomain: subdomainSchema },
      },
      async (input, extra) => {
        try {
          const { actor, limits } = ctxOf(extra);
          return ok(
            await updateSubdomain({
              id: input.id,
              subdomain: input.subdomain,
              actor,
              limits,
            })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'update_emoji',
      {
        title: 'Set project emoji',
        description: "Set or clear a project's emoji icon. Pass null to clear it.",
        inputSchema: { id: projectIdSchema, emoji: emojiSchema.nullable() },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await updateEmoji({ id: input.id, emoji: input.emoji, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'delete_project',
      {
        title: 'Delete project',
        description: 'Permanently delete a project and all of its hosted files.',
        inputSchema: { id: projectIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await deleteProject({ id: input.id, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    // --- Visibility & sharing -------------------------------------------------

    server.registerTool(
      'set_visibility',
      {
        title: 'Set visibility',
        description:
          'Set a project to public, private, or shared. Private/shared require a paid plan.',
        inputSchema: { id: projectIdSchema, visibility: visibilitySchema },
      },
      async (input, extra) => {
        try {
          const { actor, limits } = ctxOf(extra);
          return ok(
            await setProjectVisibility({
              id: input.id,
              visibility: input.visibility,
              actor,
              limits,
            })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'list_shares',
      {
        title: 'List shares',
        description: 'List the emails a shared project has been granted to.',
        inputSchema: { id: projectIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await listProjectShares({ id: input.id, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'add_share',
      {
        title: 'Add share',
        description: 'Grant a specific email view access to a shared project.',
        inputSchema: { id: projectIdSchema, email: shareEmailSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await addProjectShare({ id: input.id, email: input.email, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'remove_share',
      {
        title: 'Remove share',
        description: "Revoke an email's view access to a shared project.",
        inputSchema: { id: projectIdSchema, email: shareEmailSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await removeProjectShare({ id: input.id, email: input.email, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    // --- Access requests --------------------------------------------------
    // Viewers of a `shared` project can ask its owner for access; these tools
    // are the owner's inbox. Approving is the same grant as add_share (it also
    // flips the request to `approved`) — approve_access_request just names the
    // action for this workflow.

    server.registerTool(
      'list_access_requests',
      {
        title: 'List access requests',
        description:
          'List access requests across the projects you own, newest activity first. ' +
          'Optionally filter by project id and/or status (pending/approved/rejected).',
        inputSchema: {
          projectId: projectIdSchema.optional(),
          status: accessRequestStatusSchema.optional(),
        },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await listAccessRequests({ projectId: input.projectId, status: input.status, actor })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'approve_access_request',
      {
        title: 'Approve access request',
        description:
          "Approve a pending access request by granting the requester's email view access to " +
          'the shared project. Equivalent to add_share, and idempotent the same way.',
        inputSchema: { id: projectIdSchema, email: shareEmailSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await addProjectShare({ id: input.id, email: input.email, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'reject_access_request',
      {
        title: 'Reject access request',
        description:
          'Decline a pending access request. The request is kept as rejected history — the ' +
          'requester may ask again, which reopens it as pending.',
        inputSchema: { id: projectIdSchema, email: shareEmailSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await rejectAccessRequest({ id: input.id, email: input.email, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    // --- Hosted files ---------------------------------------------------------

    server.registerTool(
      'list_files',
      {
        title: 'List files',
        description: "List a project's hosted files (path, size, content type).",
        inputSchema: { id: projectIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await listProjectFiles({ id: input.id, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'read_file',
      {
        title: 'Read file',
        description:
          "Read a text file's content. Binary files return content: null and editable: false.",
        inputSchema: { id: projectIdSchema, path: filePathSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await readProjectFile({ id: input.id, path: input.path, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'save_file',
      {
        title: 'Save text file',
        description: 'Create or overwrite a text file with UTF-8 content.',
        inputSchema: { id: projectIdSchema, path: filePathSchema, content: fileContentSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await saveProjectFile({ id: input.id, path: input.path, content: input.content, actor })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'create_upload_urls',
      {
        title: 'Create upload URLs',
        description:
          'Get presigned PUT URLs to upload files directly to storage — the way to add or ' +
          'replace site files (HTML/CSS/JS/images/fonts/…). Workflow: (1) call this with each ' +
          "file's path and exact byte size (a folder is just many files; expand any .zip into " +
          'individual files first — zips are not uploaded as-is); (2) for each returned entry, ' +
          'HTTP PUT the raw bytes to its `url` with header `Content-Type: <contentType>` and a ' +
          'body of exactly the declared size (Content-Length is pinned into the signature); ' +
          '(3) call purge_uploads with the same paths so the new content is served immediately. ' +
          'Max 500 files per call; per-file size and total-storage limits apply to your plan.',
        inputSchema: { id: projectIdSchema, files: presignFilesSchema },
      },
      async (input, extra) => {
        try {
          const { actor, limits } = ctxOf(extra);
          return ok(
            await createProjectUploadUrls({ id: input.id, files: input.files, actor, limits })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'purge_uploads',
      {
        title: 'Purge uploads',
        description:
          'Invalidate the edge cache for paths you just uploaded via create_upload_urls, so the ' +
          'new content is served immediately instead of after the cache TTL. Call this once your ' +
          'PUTs complete.',
        inputSchema: { id: projectIdSchema, paths: purgePathsSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await purgeProjectUploads({ id: input.id, paths: input.paths, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'upload_file',
      {
        title: 'Upload file',
        description:
          'Upload a single file (text or binary) into a project in one call — use encoding ' +
          '"base64" for binary assets (images, fonts, …) and "utf8" for text. Counts against ' +
          'your storage quota. PREFER create_upload_urls instead: it uploads directly to storage ' +
          '(no size limit from passing bytes through this call) and handles folders/many files. ' +
          'Reach for this only for a quick one-off small file you already have in hand.',
        inputSchema: {
          id: projectIdSchema,
          path: filePathSchema,
          content: uploadContentSchema,
          encoding: z.enum(['utf8', 'base64']).default('utf8'),
        },
      },
      async (input, extra) => {
        try {
          const { actor, limits } = ctxOf(extra);
          return ok(
            await uploadProjectFile({
              id: input.id,
              path: input.path,
              content: input.content,
              encoding: input.encoding,
              actor,
              limits,
            })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'rename_file',
      {
        title: 'Rename file',
        description: 'Move/rename a file within a project. Rejected if the destination exists.',
        inputSchema: { id: projectIdSchema, fromPath: filePathSchema, toPath: filePathSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await renameProjectFile({
              id: input.id,
              fromPath: input.fromPath,
              toPath: input.toPath,
              actor,
            })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'delete_file',
      {
        title: 'Delete file',
        description: 'Delete a single file from a project.',
        inputSchema: { id: projectIdSchema, path: filePathSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await deleteProjectFile({ id: input.id, path: input.path, actor }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    // --- Labels ---------------------------------------------------------------

    server.registerTool(
      'list_labels',
      {
        title: 'List labels',
        description:
          'List the labels you own, each with how many projects it is assigned to. Pass a ' +
          "returned label `id` to list_projects's `label` filter, or to assign_label to tag a " +
          'project.',
        inputSchema: {},
      },
      async (_input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(await listLabels({ id: actor.id, email: actor.email }));
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'create_label',
      {
        title: 'Create label',
        description:
          'Create a personal label for grouping projects. Names are normalized (trimmed, ' +
          'lowercased) and must be unique across your labels. ' +
          `Color must be one of: ${LABEL_COLORS.join(', ')}.`,
        inputSchema: { name: labelNameSchema, color: labelColorSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await createLabel({ name: input.name, color: input.color, owner: actor.email })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'assign_label',
      {
        title: 'Assign label',
        description:
          'Attach one of your labels to one of your projects. Idempotent — re-assigning an ' +
          'already-attached label is a no-op.',
        inputSchema: { projectId: projectIdSchema, labelId: labelIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await assignLabel({
              projectId: input.projectId,
              labelId: input.labelId,
              requester: { id: actor.id, email: actor.email },
            })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'unassign_label',
      {
        title: 'Unassign label',
        description: 'Detach a label from a project. The label itself is kept.',
        inputSchema: { projectId: projectIdSchema, labelId: labelIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await unassignLabel({
              projectId: input.projectId,
              labelId: input.labelId,
              requester: { id: actor.id, email: actor.email },
            })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );

    server.registerTool(
      'delete_label',
      {
        title: 'Delete label',
        description:
          'Permanently delete a label and remove it from every project it was assigned to. ' +
          'Projects keep their other labels.',
        inputSchema: { id: labelIdSchema },
      },
      async (input, extra) => {
        try {
          const { actor } = ctxOf(extra);
          return ok(
            await deleteLabel({ id: input.id, requester: { id: actor.id, email: actor.email } })
          );
        } catch (err) {
          return toMcpError(err);
        }
      }
    );
  },
  {
    serverInfo: { name: 'hostleaf', version: '1.0.0' },
    capabilities: { tools: {} },
  },
  {
    // Must match where the [transport] route lives: src/app/api/[transport].
    basePath: '/api',
    verboseLogs: process.env.NODE_ENV !== 'production',
  }
);
