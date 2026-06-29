import { count, desc, gt, gte, inArray, sql } from 'drizzle-orm';
import { usageByProject } from '@/lib/storage';
import { db } from '@/server/db';
import { user as authUser, session } from '@/server/db/auth-schema';
import { projects, projectTraffic } from '@/server/db/schema';
import { listLabels, type LabelListItem } from '@/server/features/labels';

/** Default window for the time-series charts. */
const DEFAULT_DAYS = 30;
/** Default size of the "top N" rankings. */
const DEFAULT_TOP = 10;

export type AdminOverview = {
  totalProjects: number;
  totalUsers: number;
  activeSessions: number;
  totalLabels: number;
};

/** Headline KPI counts for the admin dashboard cards. */
export const getOverview = async (): Promise<AdminOverview> => {
  const [[projectRow], [userRow], [sessionRow], labels] = await Promise.all([
    db.select({ value: count() }).from(projects),
    db.select({ value: count() }).from(authUser),
    // Sessions whose expiry is still in the future are "active".
    db
      .select({ value: count() })
      .from(session)
      .where(gt(session.expiresAt, sql`now()`)),
    listLabels(),
  ]);

  return {
    totalProjects: projectRow?.value ?? 0,
    totalUsers: userRow?.value ?? 0,
    activeSessions: sessionRow?.value ?? 0,
    totalLabels: labels.length,
  };
};

export type DailyCount = { day: string; count: number };

/**
 * Count of rows per day over the last `days`, ordered oldest-first. Days with no
 * activity are omitted (the chart fills gaps client-side). `column` is a
 * `created_at` timestamp; the cutoff keeps the scan bounded.
 */
const dailyCounts = (
  table: typeof projects | typeof authUser,
  column: typeof projects.createdAt | typeof authUser.createdAt,
  days: number
): Promise<DailyCount[]> =>
  db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${column}), 'YYYY-MM-DD')`,
      count: count(),
    })
    .from(table)
    .where(gt(column, sql`now() - make_interval(days => ${days})`))
    .groupBy(sql`date_trunc('day', ${column})`)
    .orderBy(sql`date_trunc('day', ${column})`);

/** Projects created per day (last `days`). */
export const getProjectsTimeseries = (days = DEFAULT_DAYS): Promise<DailyCount[]> =>
  dailyCounts(projects, projects.createdAt, days);

/** New user signups per day (last `days`). */
export const getSignupsTimeseries = (days = DEFAULT_DAYS): Promise<DailyCount[]> =>
  dailyCounts(authUser, authUser.createdAt, days);

export type OwnerUsage = { owner: string; name: string | null; projectCount: number };

/**
 * Top project creators by count. `projects.owner` stores the creator's email,
 * so we left-join `user` on email to surface a display name when available.
 */
export const getTopOwners = (limit = DEFAULT_TOP): Promise<OwnerUsage[]> =>
  db
    .select({
      owner: projects.owner,
      name: authUser.name,
      projectCount: count(projects.id),
    })
    .from(projects)
    .leftJoin(authUser, sql`${authUser.email} = ${projects.owner}`)
    .groupBy(projects.owner, authUser.name)
    .orderBy(desc(count(projects.id)))
    .limit(limit);

/** Label usage (reuses the labels feature; already returns projectCount). */
export const getLabelUsage = (): Promise<LabelListItem[]> => listLabels();

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean;
  banReason: string | null;
  banExpires: Date | null;
  createdAt: Date;
  projectCount: number;
};

/**
 * Every user with how many projects they own, newest first. Powers the admin
 * users page. `projects.owner` stores the creator's email, so we left-join on
 * email and count (unused labels/users still report 0).
 */
export const listAllUsers = (): Promise<AdminUser[]> =>
  db
    .select({
      id: authUser.id,
      name: authUser.name,
      email: authUser.email,
      role: authUser.role,
      banned: sql<boolean>`coalesce(${authUser.banned}, false)`.mapWith(Boolean),
      banReason: authUser.banReason,
      banExpires: authUser.banExpires,
      createdAt: authUser.createdAt,
      projectCount: count(projects.id),
    })
    .from(authUser)
    .leftJoin(projects, sql`${projects.owner} = ${authUser.email}`)
    .groupBy(authUser.id)
    .orderBy(desc(authUser.createdAt));

export type StorageUsage = {
  totalBytes: number;
  totalFiles: number;
  topProjects: {
    projectId: string;
    name: string | null;
    subdomain: string | null;
    bytes: number;
    files: number;
  }[];
};

/**
 * Storage consumed across the platform plus the heaviest projects. Aggregates a
 * bucket-wide listing (see `usageByProject`) and joins project names for the
 * top `limit`. The bucket-wide object scan is the cost here — fine at the current scale.
 */
export const getStorageUsage = async (limit = DEFAULT_TOP): Promise<StorageUsage> => {
  const usage = await usageByProject();

  const totalBytes = usage.reduce((sum, u) => sum + u.bytes, 0);
  const totalFiles = usage.reduce((sum, u) => sum + u.files, 0);

  const top = usage.slice(0, limit);
  const ids = top.map((u) => u.projectId);
  const names = ids.length
    ? await db
        .select({ id: projects.id, name: projects.name, subdomain: projects.subdomain })
        .from(projects)
        .where(inArray(projects.id, ids))
    : [];
  const byId = new Map(names.map((p) => [p.id, p]));

  return {
    totalBytes,
    totalFiles,
    topProjects: top.map((u) => ({
      projectId: u.projectId,
      name: byId.get(u.projectId)?.name ?? null,
      subdomain: byId.get(u.projectId)?.subdomain ?? null,
      bytes: u.bytes,
      files: u.files,
    })),
  };
};

export type TrafficUsage = {
  totalRequests: number;
  totalBytes: number;
  timeseries: DailyCount[];
  topProjects: {
    projectId: string;
    name: string | null;
    subdomain: string | null;
    requests: number;
    bytes: number;
  }[];
};

/**
 * Hosted-site traffic over the last `days`, read from the `project_traffic`
 * rollup the site-server Worker maintains. Returns headline totals, a per-day
 * request series for the chart, and the busiest projects.
 */
export const getTrafficUsage = async (
  days = DEFAULT_DAYS,
  limit = DEFAULT_TOP
): Promise<TrafficUsage> => {
  const since = sql`current_date - make_interval(days => ${days})`;

  const [[totals], timeseries, top] = await Promise.all([
    db
      .select({
        requests: sql<number>`coalesce(sum(${projectTraffic.requests}), 0)`.mapWith(Number),
        bytes: sql<number>`coalesce(sum(${projectTraffic.bytes}), 0)`.mapWith(Number),
      })
      .from(projectTraffic)
      .where(gte(projectTraffic.day, since)),

    db
      .select({
        day: sql<string>`to_char(${projectTraffic.day}, 'YYYY-MM-DD')`,
        count: sql<number>`coalesce(sum(${projectTraffic.requests}), 0)`.mapWith(Number),
      })
      .from(projectTraffic)
      .where(gte(projectTraffic.day, since))
      .groupBy(projectTraffic.day)
      .orderBy(projectTraffic.day),

    db
      .select({
        projectId: projectTraffic.projectId,
        name: projects.name,
        subdomain: projects.subdomain,
        requests: sql<number>`coalesce(sum(${projectTraffic.requests}), 0)`.mapWith(Number),
        bytes: sql<number>`coalesce(sum(${projectTraffic.bytes}), 0)`.mapWith(Number),
      })
      .from(projectTraffic)
      // Inner join so rows for deleted projects drop out of the display.
      .innerJoin(projects, sql`${projects.id} = ${projectTraffic.projectId}`)
      .where(gte(projectTraffic.day, since))
      .groupBy(projectTraffic.projectId, projects.name, projects.subdomain)
      .orderBy(desc(sql`sum(${projectTraffic.requests})`))
      .limit(limit),
  ]);

  return {
    totalRequests: totals?.requests ?? 0,
    totalBytes: totals?.bytes ?? 0,
    timeseries,
    topProjects: top,
  };
};
