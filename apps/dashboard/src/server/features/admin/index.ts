import { count, desc, gt, gte, inArray, sql } from 'drizzle-orm';
import { isPlanSlug, type PlanSlug } from '@/lib/plan-limits';
import { usageByProject } from '@/lib/storage';
import { userIsSuspended, userRole, workos } from '@/server/auth';
import { db } from '@/server/db';
import { projects, projectTraffic, subscriptions } from '@/server/db/schema';
import { listLabels, type LabelListItem } from '@/server/features/labels';

/** Default window for the time-series charts. */
const DEFAULT_DAYS = 30;
/** Default size of the "top N" rankings. */
const DEFAULT_TOP = 10;

export type AdminOverview = {
  totalProjects: number;
  totalUsers: number;
  totalLabels: number;
};

/** Headline KPI counts for the admin dashboard cards. */
export const getOverview = async (): Promise<AdminOverview> => {
  const [[projectRow], users, labels] = await Promise.all([
    db.select({ value: count() }).from(projects),
    // Users are owned by WorkOS; count them across the environment.
    workos.userManagement.listUsers().then((page) => page.autoPagination()),
    listLabels(),
  ]);

  return {
    totalProjects: projectRow?.value ?? 0,
    totalUsers: users.length,
    totalLabels: labels.length,
  };
};

export type DailyCount = { day: string; count: number };

/** Projects created per day (last `days`), oldest-first; empty days omitted. */
export const getProjectsTimeseries = (days = DEFAULT_DAYS): Promise<DailyCount[]> =>
  db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${projects.createdAt}), 'YYYY-MM-DD')`,
      count: count(),
    })
    .from(projects)
    .where(gt(projects.createdAt, sql`now() - make_interval(days => ${days})`))
    .groupBy(sql`date_trunc('day', ${projects.createdAt})`)
    .orderBy(sql`date_trunc('day', ${projects.createdAt})`);

/**
 * New user signups per day (last `days`). Users live in WorkOS, so we list them
 * and bucket by `createdAt` in memory (fine at the current internal scale).
 */
export const getSignupsTimeseries = async (days = DEFAULT_DAYS): Promise<DailyCount[]> => {
  const users = await workos.userManagement.listUsers().then((page) => page.autoPagination());

  const cutoff = Date.now() - days * 86_400_000;
  const byDay = new Map<string, number>();
  for (const user of users) {
    const created = new Date(user.createdAt);
    if (created.getTime() < cutoff) continue;
    const day = created.toISOString().slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return [...byDay.entries()]
    .map(([day, n]) => ({ day, count: n }))
    .sort((a, b) => a.day.localeCompare(b.day));
};

export type OwnerUsage = { owner: string; name: string | null; projectCount: number };

/**
 * Top project creators by count. `projects.owner` stores the creator's email.
 * Names live in WorkOS; the table falls back to the email, so we don't pay an
 * extra per-owner lookup here.
 */
export const getTopOwners = (limit = DEFAULT_TOP): Promise<OwnerUsage[]> =>
  db
    .select({
      owner: projects.owner,
      name: sql<string | null>`null`,
      projectCount: count(projects.id),
    })
    .from(projects)
    .groupBy(projects.owner)
    .orderBy(desc(count(projects.id)))
    .limit(limit);

/** Label usage (reuses the labels feature; already returns projectCount). */
export const getLabelUsage = (): Promise<LabelListItem[]> => listLabels();

export type AdminUser = {
  /** WorkOS user id. */
  id: string;
  name: string;
  email: string;
  /** Effective role — metadata `role`, or `admin` via the bootstrap allow-list. */
  role: 'admin' | 'member';
  /** Suspended (locked out) via metadata. */
  suspended: boolean;
  createdAt: string;
  projectCount: number;
  /** Effective billing tier — `free` when the user has no subscription row. */
  plan: PlanSlug;
  /** Raw Stripe status (`active` | `trialing` | `past_due` | …), null if never
   * subscribed. */
  subscriptionStatus: string | null;
  /** End of the current paid period (ISO), null on Free / never subscribed. */
  currentPeriodEnd: string | null;
};

/**
 * Every WorkOS user with how many projects they own, newest first. Powers the
 * admin users page. Role and suspension come from WorkOS user metadata; project
 * counts and billing tier are joined by owner email from Postgres.
 */
export const listAllUsers = async (): Promise<AdminUser[]> => {
  const [users, ownerCounts, subs] = await Promise.all([
    workos.userManagement.listUsers().then((page) => page.autoPagination()),
    db
      .select({ owner: projects.owner, projectCount: count(projects.id) })
      .from(projects)
      .groupBy(projects.owner),
    db
      .select({
        email: subscriptions.email,
        planSlug: subscriptions.planSlug,
        subscriptionStatus: subscriptions.subscriptionStatus,
        currentPeriodEnd: subscriptions.currentPeriodEnd,
      })
      .from(subscriptions),
  ]);

  const countByEmail = new Map(ownerCounts.map((row) => [row.owner, row.projectCount]));
  const subByEmail = new Map(subs.map((row) => [row.email, row]));

  return users
    .map((u) => {
      const name = u.name || [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.email;
      // Subscriptions are keyed on the lowercased email (matches projects.owner).
      const sub = subByEmail.get(u.email.toLowerCase());
      return {
        id: u.id,
        name,
        email: u.email,
        role: userRole(u),
        suspended: userIsSuspended(u),
        createdAt: u.createdAt,
        projectCount: countByEmail.get(u.email) ?? 0,
        plan: sub && isPlanSlug(sub.planSlug) ? sub.planSlug : 'free',
        subscriptionStatus: sub?.subscriptionStatus ?? null,
        currentPeriodEnd: sub?.currentPeriodEnd?.toISOString() ?? null,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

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
