import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { setUserRole, setUserSuspended } from '@/server/auth';
import {
  getLabelUsage,
  getOverview,
  getProjectsTimeseries,
  getSignupsTimeseries,
  getStorageUsage,
  getTopOwners,
  getTrafficUsage,
  listAllUsers,
} from '@/server/features/admin';
import { listFeedback, setFeedbackResolved } from '@/server/features/feedback';
import { feedbackFilterSchema } from '@/server/features/feedback/schemas';
import { listAllProjects } from '@/server/features/projects';
import { adminProcedure, createTRPCRouter } from '../init';

// Bounded window for the time-series queries so the client can't ask for an
// unbounded scan. Days are clamped to a sane range.
const daysInput = z.object({ days: z.number().int().min(1).max(365).optional() });

/**
 * Admin-only usage metrics for the monitoring dashboard. Every procedure uses
 * `adminProcedure`, so non-admins get FORBIDDEN regardless of the UI gate.
 */
export const adminRouter = createTRPCRouter({
  overview: adminProcedure.query(() => getOverview()),

  projectsTimeseries: adminProcedure
    .input(daysInput.optional())
    .query(({ input }) => getProjectsTimeseries(input?.days)),

  signupsTimeseries: adminProcedure
    .input(daysInput.optional())
    .query(({ input }) => getSignupsTimeseries(input?.days)),

  topOwners: adminProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).optional() }).optional())
    .query(({ input }) => getTopOwners(input?.limit)),

  labelUsage: adminProcedure.query(() => getLabelUsage()),

  // Every hosted project across all owners — the admin projects table. Mirrors
  // the (owner-scoped) `project.list` shape so the page reuses its rendering.
  listProjects: adminProcedure
    .input(z.object({ search: z.string().optional(), label: z.string().optional() }).optional())
    .query(({ input }) => listAllProjects(input ?? {})),

  storageUsage: adminProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).optional() }).optional())
    .query(({ input }) => getStorageUsage(input?.limit)),

  trafficUsage: adminProcedure
    .input(daysInput.extend({ limit: z.number().int().min(1).max(50).optional() }).optional())
    .query(({ input }) => getTrafficUsage(input?.days, input?.limit)),

  // --- User management --------------------------------------------------------
  // Role and suspension are stored in WorkOS user metadata (no organizations).
  // Acting on your own account is rejected so an admin can't lock themselves out
  // (the UI also hides self-actions). There is no password management — auth is
  // social OAuth only.

  listUsers: adminProcedure.query(() => listAllUsers()),

  setRole: adminProcedure
    .input(z.object({ userId: z.string().min(1), role: z.enum(['admin', 'member']) }))
    .mutation(({ ctx, input }) => {
      rejectSelf(ctx.userId, input.userId);
      return setUserRole(input.userId, input.role);
    }),

  setSuspended: adminProcedure
    .input(z.object({ userId: z.string().min(1), suspended: z.boolean() }))
    .mutation(({ ctx, input }) => {
      rejectSelf(ctx.userId, input.userId);
      return setUserSuspended(input.userId, input.suspended);
    }),

  // --- Feedback ---------------------------------------------------------------
  // Triage for the "Send feedback" popover submissions: list by open/resolved
  // state and flip `resolvedAt`. Submission itself lives on `feedback.create`.

  listFeedback: adminProcedure
    .input(z.object({ filter: feedbackFilterSchema }))
    .query(({ input }) => listFeedback(input.filter)),

  resolveFeedback: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ input }) => setFeedbackResolved(input.id, true)),

  unresolveFeedback: adminProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ input }) => setFeedbackResolved(input.id, false)),
});

/** Guard against an admin changing their own role / suspending themselves. */
function rejectSelf(actingUserId: string, targetUserId: string): void {
  if (actingUserId === targetUserId) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'You cannot modify your own account.' });
  }
}
