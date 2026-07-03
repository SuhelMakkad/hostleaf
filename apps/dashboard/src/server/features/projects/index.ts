import { TRPCError } from '@trpc/server';
import { and, asc, count, desc, eq, inArray, or, sql } from 'drizzle-orm';
import type { PlanLimits } from '@/lib/plan-limits';
import { purgeSiteContent, purgeSubdomainCache } from '@/lib/site-server';
import {
  deleteFile,
  deleteProjectFiles,
  listFiles,
  moveFile,
  presignUploads,
  readFile,
  UploadError,
  uploadFiles,
  usageForProjects,
  type PresignedUpload,
  type PresignInput,
} from '@/lib/storage';
import { db } from '@/server/db';
import {
  accessRequests,
  labels,
  projectLabels,
  projects,
  projectShares,
  type AccessRequest,
  type AccessRequestStatus,
  type Label,
  type Project,
  type ProjectShare,
  type Visibility,
} from '@/server/db/schema';
import {
  assertCanChooseSubdomain,
  assertCanRenameSubdomain,
  assertFileSizeAllowed,
  assertProjectCount,
  assertStorageHeadroom,
  assertVisibilityAllowed,
} from '@/server/features/billing/gate';
import { sendAccessRequestedEmail, sendProjectSharedEmail } from '@/server/features/email';
import { generateProjectId } from '@/utils/project-id';
import { siteUrl } from '@/utils/site-url';
import { normalizeSubdomain, subdomainErrorMessage, validateSubdomain } from '@/utils/subdomain';

export type ProjectWithLabels = Project & { labels: Label[] };

export type SubdomainAvailability = { available: boolean; reason?: string };

/**
 * The signed-in user acting on a project. `id`/`email` identify them (the
 * `owner` column stores the email, but we match the id too — see
 * `isProjectOwner`); `isAdmin` lets the admin panel reach across owners.
 */
export type Actor = { id: string; email: string; isAdmin: boolean };

/** Identifies the requester for ownership checks that don't grant admin reach. */
export type Requester = { id: string; email: string };

// SQL predicate: rows owned by `r`. Mirrors `isProjectOwner` — matches the
// stored email or, defensively, the user id.
const ownedBy = (r: Requester) => or(eq(projects.owner, r.email), eq(projects.owner, r.id));

// How many projects `r` owns — backs the per-tier project-count gate.
const countProjectsOwnedBy = async (r: Requester): Promise<number> => {
  const [row] = await db.select({ value: count() }).from(projects).where(ownedBy(r));
  return row?.value ?? 0;
};

// The ids of every project `r` owns — used to sum their storage for the quota.
const projectIdsOwnedBy = async (r: Requester): Promise<string[]> => {
  const rows = await db.select({ id: projects.id }).from(projects).where(ownedBy(r));
  return rows.map((row) => row.id);
};

export type OwnerUsage = { projectCount: number; storageBytes: number };

/**
 * The requester's current consumption — projects owned and total bytes stored
 * across them — for the Usage page. Storage is summed by listing each project's
 * object prefix (see `usageForProjects`): O(projects) LIST calls, fine at the
 * current scale. The same numbers the per-tier gates check against.
 */
export const getOwnerUsage = async (requester: Requester): Promise<OwnerUsage> => {
  const ids = await projectIdsOwnedBy(requester);
  const storageBytes = await usageForProjects(ids);
  return { projectCount: ids.length, storageBytes };
};

// Postgres unique_violation. Surfaced when two projects race for the same
// subdomain — the DB constraint is the source of truth, not a pre-check.
const isUniqueViolation = (err: unknown): boolean =>
  typeof err === 'object' &&
  err !== null &&
  'code' in err &&
  (err as { code: unknown }).code === '23505';

const takenError = () =>
  new TRPCError({ code: 'CONFLICT', message: 'That subdomain is already taken. Try another.' });

/**
 * Fetch the labels for the given project ids in one round-trip and group them
 * by project, each list ordered by name. Returns an empty array for projects
 * with no labels so callers can spread `{ ...project, labels }` unconditionally.
 */
const labelsByProject = async (projectIds: string[]): Promise<Map<string, Label[]>> => {
  const grouped = new Map<string, Label[]>();
  if (projectIds.length === 0) return grouped;
  const rows = await db
    .select({ projectId: projectLabels.projectId, label: labels })
    .from(projectLabels)
    .innerJoin(labels, eq(labels.id, projectLabels.labelId))
    .where(inArray(projectLabels.projectId, projectIds))
    .orderBy(asc(labels.name));
  for (const { projectId, label } of rows) {
    const list = grouped.get(projectId);
    if (list) list.push(label);
    else grouped.set(projectId, [label]);
  }
  return grouped;
};

// Core list query. `ownerCondition` scopes the result to a single owner; pass
// `undefined` only from the admin path, which intentionally spans all owners.
const queryProjects = async (
  input: { search?: string; label?: string },
  ownerCondition: ReturnType<typeof ownedBy> | undefined
): Promise<{ items: ProjectWithLabels[] }> => {
  const search = input.search?.trim();
  const labelId = input.label && input.label !== 'all' ? input.label : undefined;
  const searchPattern = search ? `%${search.toLowerCase()}%` : undefined;
  const searchCondition = searchPattern
    ? or(
        sql`lower(${projects.name}) like ${searchPattern}`,
        sql`lower(${projects.owner}) like ${searchPattern}`,
        sql`lower(${projects.id}) like ${searchPattern}`
      )
    : undefined;

  let rows: Project[];
  if (labelId) {
    rows = await db
      .select({ project: projects })
      .from(projects)
      .innerJoin(projectLabels, eq(projectLabels.projectId, projects.id))
      .where(and(eq(projectLabels.labelId, labelId), searchCondition, ownerCondition))
      .orderBy(desc(projects.createdAt))
      .then((result) => result.map(({ project }) => project));
  } else {
    rows = await db
      .select()
      .from(projects)
      .where(and(searchCondition, ownerCondition))
      .orderBy(desc(projects.createdAt));
  }

  const byProject = await labelsByProject(rows.map((p) => p.id));
  const items = rows.map((p) => ({ ...p, labels: byProject.get(p.id) ?? [] }));

  return { items };
};

// Owner-scoped project list — backs the regular dashboard. Even an admin only
// sees their own projects here; the admin panel uses `listAllProjects`.
export const listProjects = (input: {
  search?: string;
  label?: string;
  requester: Requester;
}): Promise<{ items: ProjectWithLabels[] }> => queryProjects(input, ownedBy(input.requester));

// Unscoped project list across all owners. Admin-only — callers must gate this
// behind `adminProcedure`.
export const listAllProjects = (input: {
  search?: string;
  label?: string;
}): Promise<{ items: ProjectWithLabels[] }> => queryProjects(input, undefined);

export const getProjectById = async (input: {
  id: string;
  actor: Actor;
}): Promise<ProjectWithLabels | null> => {
  const project = await db.query.projects.findFirst({ where: eq(projects.id, input.id) });
  // Missing stays `null` (the UI renders a not-found state); existing-but-
  // unowned is a FORBIDDEN so ids can't be probed.
  if (!project) return null;
  assertAccess(project, input.actor);
  const byProject = await labelsByProject([project.id]);
  return { ...project, labels: byProject.get(project.id) ?? [] };
};

// Live availability check for the create/rename forms. Returns the validation
// error (if any) or whether the (valid) label is free.
export const checkSubdomain = async (input: {
  subdomain: string;
}): Promise<SubdomainAvailability> => {
  const value = normalizeSubdomain(input.subdomain);
  const error = validateSubdomain(value);
  if (error) return { available: false, reason: subdomainErrorMessage(error) };
  const existing = await db.query.projects.findFirst({
    where: eq(projects.subdomain, value),
    columns: { id: true },
  });
  return existing
    ? { available: false, reason: 'That subdomain is already taken.' }
    : { available: true };
};

export const createProject = async (input: {
  name: string;
  // Already-normalized subdomain, or undefined to fall back to a random id.
  subdomain?: string;
  owner: string;
  // Optional Notion-style page icon; undefined leaves it null (Globe fallback).
  emoji?: string;
  // The owner's plan limits (from ctx.limits) — gates project count and whether
  // a custom subdomain may be chosen.
  limits: PlanLimits;
}): Promise<Project> => {
  // The owner is stamped from the session as their email; match the id too so
  // counts/usage line up with `ownedBy`.
  const requester: Requester = { id: input.owner, email: input.owner };

  // Gate: project count for the tier (block only new creates; existing are kept).
  assertProjectCount(await countProjectsOwnedBy(requester), input.limits);
  // Gate: only paid plans may choose a custom subdomain. Free users fall back to
  // the auto-generated id (their request shouldn't carry one — the route strips
  // it — but enforce here too so the feature layer is authoritative).
  if (input.subdomain) assertCanChooseSubdomain(input.limits);

  // `id` is the immutable storage prefix; `subdomain` is the public label.
  // When the user doesn't pick one, they coincide (the prior behavior).
  const id = generateProjectId();
  const subdomain = input.subdomain ?? id;
  try {
    const [row] = await db
      .insert(projects)
      .values({ id, subdomain, name: input.name, owner: input.owner, emoji: input.emoji })
      .returning();
    if (!row) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
    // Only a user-chosen label could have been hit (and negatively cached)
    // before it existed; a fresh random id never was.
    if (input.subdomain) await purgeSubdomainCache([input.subdomain]);
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) throw takenError();
    throw err;
  }
};

// Rename the public subdomain. `id` (and therefore storage) is untouched, so
// this is a single-column update — no files move.
export const updateSubdomain = async (input: {
  id: string;
  subdomain: string;
  actor: Actor;
  limits: PlanLimits;
}): Promise<Project> => {
  // Gate: renaming a subdomain is a Pro feature — a step above choosing one at
  // create (Standard can pick once, only Pro can rename later).
  assertCanRenameSubdomain(input.limits);
  // Access check doubles as the load of the previous label, which we purge from
  // the site-server's resolver cache too — otherwise it keeps serving until TTL.
  const current = await requireProjectAccess(input.id, input.actor);

  try {
    const [row] = await db
      .update(projects)
      .set({ subdomain: input.subdomain })
      .where(eq(projects.id, input.id))
      .returning();
    if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found.' });
    // Purge old (stop serving it) and new (clear any negative cache entry).
    await purgeSubdomainCache([current.subdomain, input.subdomain]);
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) throw takenError();
    throw err;
  }
};

// Set or clear the project's emoji. A single-column update with nothing served
// off it, so no cache purge is needed (unlike updateSubdomain).
export const updateEmoji = async (input: {
  id: string;
  emoji: string | null;
  actor: Actor;
}): Promise<Project> => {
  await requireProjectAccess(input.id, input.actor);
  const [row] = await db
    .update(projects)
    .set({ emoji: input.emoji })
    .where(eq(projects.id, input.id))
    .returning();
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found.' });
  return row;
};

export const deleteProject = async (input: {
  id: string;
  actor: Actor;
}): Promise<{ id: string }> => {
  await requireProjectAccess(input.id, input.actor);
  // Remove the hosted files first; if that fails we keep the metadata row
  // so the project (and its now-orphaned prefix) stays visible and
  // retryable rather than silently leaking storage.
  await deleteProjectFiles(input.id);
  await db.delete(projects).where(eq(projects.id, input.id));
  return { id: input.id };
};

// --- Access control ---------------------------------------------------------

/**
 * Whether `user` is the project's owner. `owner` is stamped from the creator's
 * email at create time, but match the id too as a defensive fallback in case the
 * stored value ever changes form.
 */
export const isProjectOwner = (project: Pick<Project, 'owner'>, user: Requester): boolean =>
  project.owner === user.email || project.owner === user.id;

// Throw FORBIDDEN unless `actor` may act on `project` — the owner always may, and
// admins may reach across owners (the admin panel drills into any project).
const assertAccess = (project: Pick<Project, 'owner'>, actor: Actor): void => {
  if (isProjectOwner(project, actor) || actor.isAdmin) return;
  throw new TRPCError({ code: 'FORBIDDEN', message: 'You do not have access to this project.' });
};

// Load a project and assert `actor` may act on it. Gates every read/file/mutation
// that targets a single project by id, so ids can't be probed across users.
const requireProjectAccess = async (id: string, actor: Actor): Promise<Project> => {
  const project = await db.query.projects.findFirst({ where: eq(projects.id, id) });
  if (!project) throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found.' });
  assertAccess(project, actor);
  return project;
};

export const setProjectVisibility = async (input: {
  id: string;
  visibility: Visibility;
  actor: Actor;
  limits: PlanLimits;
}): Promise<Project> => {
  // Gate: private/shared visibility is paid-only; Free sites stay public.
  assertVisibilityAllowed(input.visibility, input.limits);
  await requireProjectAccess(input.id, input.actor);
  const [row] = await db
    .update(projects)
    .set({ visibility: input.visibility })
    .where(eq(projects.id, input.id))
    .returning();
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found.' });
  // The site-server caches subdomain→(id, visibility); purge so a public⇄private
  // flip takes effect immediately instead of after the resolver TTL.
  await purgeSubdomainCache([row.subdomain]);
  return row;
};

export const listProjectShares = async (input: {
  id: string;
  actor: Actor;
}): Promise<ProjectShare[]> => {
  await requireProjectAccess(input.id, input.actor);
  return db.query.projectShares.findMany({
    where: eq(projectShares.projectId, input.id),
    orderBy: asc(projectShares.email),
  });
};

export const addProjectShare = async (input: {
  id: string;
  email: string;
  actor: Actor;
}): Promise<ProjectShare> => {
  const project = await requireProjectAccess(input.id, input.actor);
  const email = input.email.trim().toLowerCase();
  const [row] = await db
    .insert(projectShares)
    .values({ projectId: input.id, email, createdBy: input.actor.email })
    .onConflictDoNothing()
    .returning();
  // The grant settles any "request access" record for this email (no-op when
  // absent; also covers the share-already-existed branch below).
  await db
    .update(accessRequests)
    .set({ status: 'approved', updatedAt: new Date() })
    .where(and(eq(accessRequests.projectId, input.id), eq(accessRequests.email, email)));
  if (row) {
    // Notify the invitee — but not when someone shares a site with themself.
    if (email !== input.actor.email.trim().toLowerCase()) {
      await sendProjectSharedEmail({
        to: email,
        sharedByEmail: input.actor.email,
        projectName: project.name,
        projectEmoji: project.emoji,
        siteUrl: siteUrl(project.subdomain),
      });
    }
    return row;
  }
  // Already granted — return the existing row so the call is idempotent.
  const existing = await db.query.projectShares.findFirst({
    where: and(eq(projectShares.projectId, input.id), eq(projectShares.email, email)),
  });
  if (!existing) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
  return existing;
};

export const removeProjectShare = async (input: {
  id: string;
  email: string;
  actor: Actor;
}): Promise<{ id: string; email: string }> => {
  await requireProjectAccess(input.id, input.actor);
  const email = input.email.trim().toLowerCase();
  await db
    .delete(projectShares)
    .where(and(eq(projectShares.projectId, input.id), eq(projectShares.email, email)));
  // No cache purge: visibility is unchanged and the site-server doesn't consult
  // shares on the serving path (access is token-based). A removed viewer keeps
  // access only until their short-lived token expires.
  return { id: input.id, email };
};

// Resolve a project by its public subdomain. Used by the /access handshake to
// map an incoming preview URL back to the project being gated.
export const getProjectBySubdomain = async (subdomain: string): Promise<Project | null> => {
  const project = await db.query.projects.findFirst({
    where: eq(projects.subdomain, subdomain),
  });
  return project ?? null;
};

/**
 * Whether `user` may view `project` given its visibility:
 *   - public  → always
 *   - owner   → always
 *   - private → any signed-in user
 *   - shared  → only with an explicit grant
 */
export const canViewProject = async (project: Project, user: Requester): Promise<boolean> => {
  if (project.visibility === 'public') return true;
  if (isProjectOwner(project, user)) return true;
  if (project.visibility === 'private') return true;
  const email = user.email.trim().toLowerCase();
  const grant = await db.query.projectShares.findFirst({
    where: and(eq(projectShares.projectId, project.id), eq(projectShares.email, email)),
    columns: { email: true },
  });
  return Boolean(grant);
};

/**
 * Record that `requester` asked the owner for access to `project`. Deduped by
 * the (projectId, email) PK: a request that is already `pending` is a no-op,
 * while a first request — or a re-request after a rejection (or a grant that
 * was later revoked) — flips the row to `pending` and emails the owner. Caller
 * must have already established the requester CANNOT view.
 */
export const requestProjectAccess = async (input: {
  project: Project;
  requester: Requester;
}): Promise<{ created: boolean }> => {
  const email = input.requester.email.trim().toLowerCase();
  const existing = await db.query.accessRequests.findFirst({
    where: and(eq(accessRequests.projectId, input.project.id), eq(accessRequests.email, email)),
    columns: { status: true },
  });
  if (existing?.status === 'pending') return { created: false }; // awaiting the owner — send nothing
  await db
    .insert(accessRequests)
    .values({ projectId: input.project.id, email })
    .onConflictDoUpdate({
      target: [accessRequests.projectId, accessRequests.email],
      set: { status: 'pending', updatedAt: new Date() },
    });
  await sendAccessRequestedEmail({
    to: input.project.owner,
    requesterEmail: email,
    projectId: input.project.id,
    projectName: input.project.name,
    projectEmoji: input.project.emoji,
  });
  return { created: true };
};

export type AccessRequestWithProject = AccessRequest & {
  project: Pick<Project, 'id' | 'name' | 'emoji' | 'subdomain'>;
};

/**
 * Access requests across every project `actor` owns, newest activity first.
 * Optionally narrowed to one project and/or one status (the requests page
 * filters). Admins see only their own projects here — this is the owner's
 * inbox, not an admin surface.
 */
export const listAccessRequests = async (input: {
  actor: Actor;
  projectId?: string;
  status?: AccessRequestStatus;
}): Promise<AccessRequestWithProject[]> => {
  const rows = await db
    .select({
      request: accessRequests,
      project: {
        id: projects.id,
        name: projects.name,
        emoji: projects.emoji,
        subdomain: projects.subdomain,
      },
    })
    .from(accessRequests)
    .innerJoin(projects, eq(accessRequests.projectId, projects.id))
    .where(
      and(
        ownedBy(input.actor),
        input.projectId ? eq(accessRequests.projectId, input.projectId) : undefined,
        input.status ? eq(accessRequests.status, input.status) : undefined
      )
    )
    .orderBy(desc(accessRequests.updatedAt));
  return rows.map((r) => ({ ...r.request, project: r.project }));
};

/**
 * Decline a pending request. The row is kept as `rejected` history; the
 * requester may ask again, which flips it back to `pending` (see
 * `requestProjectAccess`). Approval has no dedicated function — granting via
 * `addProjectShare` marks the request `approved`.
 */
export const rejectAccessRequest = async (input: {
  id: string;
  email: string;
  actor: Actor;
}): Promise<{ id: string; email: string }> => {
  await requireProjectAccess(input.id, input.actor);
  const email = input.email.trim().toLowerCase();
  const [row] = await db
    .update(accessRequests)
    .set({ status: 'rejected', updatedAt: new Date() })
    .where(
      and(
        eq(accessRequests.projectId, input.id),
        eq(accessRequests.email, email),
        // Only a pending request can be rejected — approving and rejecting race
        // benignly instead of a reject silently shadowing a granted share.
        eq(accessRequests.status, 'pending')
      )
    )
    .returning();
  if (!row) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'No pending request for this email.' });
  }
  return { id: input.id, email };
};

// --- Hosted files -----------------------------------------------------------
// Each op gates on project access first, so the file routes can't be used to
// read or mutate another user's hosted files by id.

export const listProjectFiles = async (input: { id: string; actor: Actor }) => {
  await requireProjectAccess(input.id, input.actor);
  return listFiles(input.id);
};

export const deleteProjectFile = async (input: {
  id: string;
  path: string;
  actor: Actor;
}): Promise<{ id: string; path: string }> => {
  const project = await requireProjectAccess(input.id, input.actor);
  try {
    await deleteFile(input.id, input.path);
    await purgeSiteContent(project.subdomain, [input.path]);
  } catch (err) {
    if (err instanceof UploadError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: err.message });
    }
    throw err;
  }
  return { id: input.id, path: input.path };
};

// The S3 client surfaces a missing object as an error named NoSuchKey/NotFound
// (or carrying a 404 status), depending on the operation and the back-end.
const isNotFound = (err: unknown): boolean => {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e.name === 'NoSuchKey' || e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404;
};

export const readProjectFile = async (input: { id: string; path: string; actor: Actor }) => {
  await requireProjectAccess(input.id, input.actor);
  try {
    return await readFile(input.id, input.path);
  } catch (err) {
    if (err instanceof UploadError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: err.message });
    }
    if (isNotFound(err)) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'File not found.' });
    }
    throw err;
  }
};

export const saveProjectFile = async (input: {
  id: string;
  path: string;
  content: string;
  actor: Actor;
}): Promise<{ id: string; path: string }> => {
  const project = await requireProjectAccess(input.id, input.actor);
  try {
    await uploadFiles(input.id, [{ path: input.path, data: Buffer.from(input.content, 'utf-8') }]);
    await purgeSiteContent(project.subdomain, [input.path]);
  } catch (err) {
    if (err instanceof UploadError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: err.message });
    }
    throw err;
  }
  return { id: input.id, path: input.path };
};

/**
 * Write a single file's bytes into a project, decoding `content` from UTF-8 text
 * or base64. A convenience write path for small/single files the caller already
 * holds in memory; bulk or large uploads should use {@link createProjectUploadUrls}
 * (direct-to-store) instead. Enforces the tier's per-file size and total-storage
 * gates; path safety, extension allow-list, and content-type are handled by
 * {@link uploadFiles}.
 */
export const uploadProjectFile = async (input: {
  id: string;
  path: string;
  content: string;
  encoding: 'utf8' | 'base64';
  actor: Actor;
  limits: PlanLimits;
}): Promise<{ id: string; path: string; bytes: number }> => {
  const project = await requireProjectAccess(input.id, input.actor);
  const data = Buffer.from(input.content, input.encoding);

  // Gate: per-file size for the tier, then total storage headroom (existing
  // usage across the owner's projects plus this file). Mirrors the presigned
  // path's gates so this write can't bypass them.
  assertFileSizeAllowed(data.byteLength, input.limits);
  const ownedIds = await projectIdsOwnedBy(input.actor);
  const used = await usageForProjects(ownedIds);
  assertStorageHeadroom(used, data.byteLength, input.limits);

  try {
    await uploadFiles(input.id, [{ path: input.path, data }]);
    await purgeSiteContent(project.subdomain, [input.path]);
  } catch (err) {
    if (err instanceof UploadError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: err.message });
    }
    throw err;
  }
  return { id: input.id, path: input.path, bytes: data.byteLength };
};

export const renameProjectFile = async (input: {
  id: string;
  fromPath: string;
  toPath: string;
  actor: Actor;
}): Promise<{ id: string; from: string; to: string }> => {
  const project = await requireProjectAccess(input.id, input.actor);
  try {
    const { from, to } = await moveFile(input.id, input.fromPath, input.toPath);
    // Both the old and new URL change at the edge — purge them so the move is
    // visible immediately instead of after the cache TTL.
    await purgeSiteContent(project.subdomain, [from, to]);
    return { id: input.id, from, to };
  } catch (err) {
    if (err instanceof UploadError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: err.message });
    }
    if (isNotFound(err)) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'File not found.' });
    }
    throw err;
  }
};

/**
 * Issue presigned PUT URLs so the browser uploads files straight to the object
 * store, bypassing the dashboard for the bytes. Gates on project access, then
 * delegates validation (path/extension/count/size) to {@link presignUploads}.
 */
export const createProjectUploadUrls = async (input: {
  id: string;
  files: PresignInput[];
  actor: Actor;
  limits: PlanLimits;
}): Promise<PresignedUpload[]> => {
  await requireProjectAccess(input.id, input.actor);

  // Gate: per-file size for the tier (presignUploads still enforces the global
  // hard cap; this rejects a Free/Standard user's oversized file first).
  for (const f of input.files) assertFileSizeAllowed(f.size, input.limits);

  // Gate: total storage quota. Sum the owner's existing usage plus this batch's
  // declared sizes and reject if it would exceed the tier's allowance. Computed
  // on demand by listing the owner's project prefixes (see usageForProjects).
  const added = input.files.reduce((sum, f) => sum + (f.size > 0 ? f.size : 0), 0);
  const ownedIds = await projectIdsOwnedBy(input.actor);
  const used = await usageForProjects(ownedIds);
  assertStorageHeadroom(used, added, input.limits);

  try {
    return await presignUploads(input.id, input.files);
  } catch (err) {
    if (err instanceof UploadError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: err.message });
    }
    throw err;
  }
};

/**
 * Invalidate the edge cache for a project's just-uploaded paths. Called by the
 * client after its direct-to-store PUTs complete, so the new content is served
 * immediately instead of after the cache TTL. Best-effort (never throws).
 */
export const purgeProjectUploads = async (input: {
  id: string;
  paths: string[];
  actor: Actor;
}): Promise<{ id: string }> => {
  const project = await requireProjectAccess(input.id, input.actor);
  await purgeSiteContent(project.subdomain, input.paths);
  return { id: input.id };
};
