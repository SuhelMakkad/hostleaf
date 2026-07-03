import { z } from 'zod';
import { ADMIN_PERMISSION } from '@/server/auth';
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
import { createTRPCRouter, userProcedure } from '../init';

const idInput = z.object({ id: projectIdSchema });

// The signed-in user acting on a project. Threaded into the feature layer so it
// scopes the list to the owner and gates by-id access (owner, or any admin).
const actorOf = (ctx: { userId: string; user: { email: string }; permissions: string[] }) => ({
  id: ctx.userId,
  email: ctx.user.email,
  isAdmin: ctx.permissions.includes(ADMIN_PERMISSION),
});

// Every procedure is authenticated: the dashboard only ever lists/serves the
// signed-in user's own projects. `create` stamps the owner from the session,
// and the by-id/file/mutation procedures re-check access in the feature layer.
export const projectRouter = createTRPCRouter({
  list: userProcedure
    .input(
      z.object({
        search: z.string().optional(),
        label: z.string().optional(),
      })
    )
    .query(({ ctx, input }) => listProjects({ ...input, requester: actorOf(ctx) })),

  byId: userProcedure
    .input(idInput)
    .query(({ ctx, input }) => getProjectById({ id: input.id, actor: actorOf(ctx) })),

  // Live availability check for the create/rename forms. Returns the validation
  // error (if any) or whether the (valid) label is free.
  checkSubdomain: userProcedure
    .input(z.object({ subdomain: z.string() }))
    .query(({ input }) => checkSubdomain(input)),

  create: userProcedure
    .input(
      z.object({
        name: projectNameSchema,
        // Blank/whitespace means "give me a random URL" — fall back to the id.
        subdomain: optionalSubdomainSchema,
        // Optional Notion-style page icon.
        emoji: emojiSchema.optional(),
      })
    )
    .mutation(({ ctx, input }) =>
      // The owner is the signed-in employee — never trusted from the client.
      // Free plans can't pick a subdomain: silently drop any provided value so
      // they get the auto-generated id (the gate in the feature layer is the
      // authoritative backstop for tampered requests).
      createProject({
        name: input.name,
        subdomain: ctx.limits.canChooseSubdomain ? input.subdomain : undefined,
        owner: ctx.user.email,
        emoji: input.emoji,
        limits: ctx.limits,
      })
    ),

  // Rename the public subdomain. `id` (and therefore storage) is untouched, so
  // this is a single-column update — no files move.
  updateSubdomain: userProcedure
    .input(z.object({ id: projectIdSchema, subdomain: subdomainSchema }))
    .mutation(({ ctx, input }) =>
      updateSubdomain({
        id: input.id,
        subdomain: input.subdomain,
        actor: actorOf(ctx),
        limits: ctx.limits,
      })
    ),

  // Set or clear the project's emoji. `null` clears it back to the default icon.
  updateEmoji: userProcedure
    .input(z.object({ id: projectIdSchema, emoji: emojiSchema.nullable() }))
    .mutation(({ ctx, input }) =>
      updateEmoji({ id: input.id, emoji: input.emoji, actor: actorOf(ctx) })
    ),

  delete: userProcedure
    .input(idInput)
    .mutation(({ ctx, input }) => deleteProject({ id: input.id, actor: actorOf(ctx) })),

  // --- Visibility & sharing ---------------------------------------------------
  // Owner-only (admins may reach across owners): the feature layer re-checks
  // access against the signed-in user.

  setVisibility: userProcedure
    .input(z.object({ id: projectIdSchema, visibility: visibilitySchema }))
    .mutation(({ ctx, input }) =>
      setProjectVisibility({
        id: input.id,
        visibility: input.visibility,
        actor: actorOf(ctx),
        limits: ctx.limits,
      })
    ),

  listShares: userProcedure
    .input(idInput)
    .query(({ ctx, input }) => listProjectShares({ id: input.id, actor: actorOf(ctx) })),

  addShare: userProcedure
    .input(z.object({ id: projectIdSchema, email: shareEmailSchema }))
    .mutation(({ ctx, input }) =>
      addProjectShare({
        id: input.id,
        email: input.email,
        actor: actorOf(ctx),
      })
    ),

  removeShare: userProcedure
    .input(z.object({ id: projectIdSchema, email: shareEmailSchema }))
    .mutation(({ ctx, input }) =>
      removeProjectShare({
        id: input.id,
        email: input.email,
        actor: actorOf(ctx),
      })
    ),

  // --- Access requests ----------------------------------------------------
  // The requests page: viewers of shared sites ask for access (via the /access
  // handshake), the owner approves (the existing addShare mutation — it marks
  // the request approved) or rejects here.

  listAccessRequests: userProcedure
    .input(
      z.object({
        projectId: projectIdSchema.optional(),
        status: accessRequestStatusSchema.optional(),
      })
    )
    .query(({ ctx, input }) => listAccessRequests({ ...input, actor: actorOf(ctx) })),

  rejectAccessRequest: userProcedure
    .input(z.object({ id: projectIdSchema, email: shareEmailSchema }))
    .mutation(({ ctx, input }) =>
      rejectAccessRequest({ id: input.id, email: input.email, actor: actorOf(ctx) })
    ),

  // --- Hosted files -----------------------------------------------------------

  files: userProcedure
    .input(idInput)
    .query(({ ctx, input }) => listProjectFiles({ id: input.id, actor: actorOf(ctx) })),

  // Issue presigned PUT URLs for a direct-to-store upload. The client expands
  // any .zip locally, then PUTs each file straight to the object store —
  // bypassing the dashboard for the bytes. Validation (path/extension/count/
  // per-file size) happens here at presign time.
  createUploadUrls: userProcedure
    .input(z.object({ id: projectIdSchema, files: presignFilesSchema }))
    .mutation(({ ctx, input }) =>
      createProjectUploadUrls({
        id: input.id,
        files: input.files,
        actor: actorOf(ctx),
        limits: ctx.limits,
      })
    ),

  // Invalidate the edge cache for paths the client just uploaded directly. Best
  // effort — the content cache TTL is the backstop.
  purgeUploads: userProcedure
    .input(z.object({ id: projectIdSchema, paths: purgePathsSchema }))
    .mutation(({ ctx, input }) =>
      purgeProjectUploads({ id: input.id, paths: input.paths, actor: actorOf(ctx) })
    ),

  deleteFile: userProcedure
    .input(z.object({ id: projectIdSchema, path: filePathSchema }))
    .mutation(({ ctx, input }) =>
      deleteProjectFile({ id: input.id, path: input.path, actor: actorOf(ctx) })
    ),

  // Rename/move a single file. Rejected if the destination already exists.
  renameFile: userProcedure
    .input(z.object({ id: projectIdSchema, fromPath: filePathSchema, toPath: filePathSchema }))
    .mutation(({ ctx, input }) =>
      renameProjectFile({
        id: input.id,
        fromPath: input.fromPath,
        toPath: input.toPath,
        actor: actorOf(ctx),
      })
    ),

  // Read a single file's content for the editor. Binary files come back with
  // `content: null` and `editable: false`.
  fileContent: userProcedure
    .input(z.object({ id: projectIdSchema, path: filePathSchema }))
    .query(({ ctx, input }) =>
      readProjectFile({ id: input.id, path: input.path, actor: actorOf(ctx) })
    ),

  // Write a single file (create or overwrite). `content` is capped at the
  // per-file byte limit; storage re-validates the real UTF-8 byte length.
  saveFile: userProcedure
    .input(z.object({ id: projectIdSchema, path: filePathSchema, content: fileContentSchema }))
    .mutation(({ ctx, input }) =>
      saveProjectFile({
        id: input.id,
        path: input.path,
        content: input.content,
        actor: actorOf(ctx),
      })
    ),
});
