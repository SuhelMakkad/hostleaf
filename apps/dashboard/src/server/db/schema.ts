import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { generateFeedbackId } from '@/utils/feedback-id';
import { generateLabelId } from '@/utils/label';
import { generateProjectId } from '@/utils/project-id';

// Identity (users, sessions) lives in WorkOS — there are no local auth tables.
// `projects.owner` / `labels.owner` / `projectShares.email` key off the WorkOS
// user's email. See previews/docs/AUTH.md.

/**
 * A site's access level, enforced by the site-server before it serves files:
 *   - `public`  — served to anyone who can reach the host (the prior behavior).
 *   - `private` — any logged-in user may view it.
 *   - `shared`  — only the owner and the emails listed in `projectShares`.
 *
 * Order matters only for the UI selector, not semantically.
 */
export const VISIBILITIES = ['public', 'private', 'shared'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/**
 * One row per hosted site.
 *
 * `id` is a short, immutable nanoid that is the project's stable identity and
 * its object-store prefix (`<bucket>/<id>/<path>` in R2). It never changes, so
 * hosted files never move.
 *
 * `subdomain` is the user-facing DNS label the site is served at
 * (`https://<subdomain>.hostleaf.cloud`). It is decoupled from `id`:
 * users may choose it at creation (or get a random one) and rename it later
 * without touching storage. The site-server resolves `subdomain -> id` to
 * locate files. See PRD §6.
 */
export const projects = pgTable(
  'projects',
  {
    id: text('id').primaryKey().$defaultFn(generateProjectId),
    // Unique DNS label; defaults to the project id when the user doesn't pick
    // one (handled at insert time). Mutable via project.updateSubdomain.
    subdomain: text('subdomain').notNull(),
    name: text('name').notNull(),
    // Optional Notion-style page icon. Null means "no emoji" — callers fall back
    // to the default Globe icon. Mutable via project.updateEmoji.
    emoji: text('emoji'),
    // Identity of the creator: the Better Auth user's email, stamped from the
    // signed-in session at create time (see src/server/auth). Used to scope the
    // dashboard to the owner and to attribute projects in the admin views.
    owner: text('owner').notNull(),
    // Access level the site-server enforces. Defaults to `public` so existing
    // rows and new sites stay served-to-anyone unless the owner opts in to
    // `private`/`shared`. Mutable via project.setVisibility.
    visibility: text('visibility', { enum: VISIBILITIES }).notNull().default('public'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('projects_owner_idx').on(table.owner),
    uniqueIndex('projects_subdomain_idx').on(table.subdomain),
  ]
);

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

/**
 * Per-person view grants for `shared` projects. One row means `email` may view
 * the site once signed in. Owner access is implicit (matched separately), so the
 * owner need not appear here. Emails are stored lowercased so membership checks
 * are exact. Cascades on project delete; `created_by` records who granted it.
 */
export const projectShares = pgTable(
  'project_shares',
  {
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.email] }),
    index('project_shares_email_idx').on(table.email),
  ]
);

export type ProjectShare = typeof projectShares.$inferSelect;
export type NewProjectShare = typeof projectShares.$inferInsert;

/**
 * An access request's lifecycle. `pending` requests await the owner's decision
 * on the requests page; `approved`/`rejected` rows are kept as history. A
 * rejected (or approved-then-unshared) requester may request again, which flips
 * the row back to `pending` and re-notifies the owner.
 */
export const ACCESS_REQUEST_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type AccessRequestStatus = (typeof ACCESS_REQUEST_STATUSES)[number];

/**
 * "Request access" records for `shared` projects. One row per (project, email)
 * — the composite PK dedupes so the owner is emailed only when a request first
 * becomes `pending`, not on repeat clicks. Granting access (addProjectShare)
 * marks the row `approved`; rows cascade on project delete. Emails are stored
 * lowercased, matching `projectShares`.
 */
export const accessRequests = pgTable(
  'access_requests',
  {
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    status: text('status', { enum: ACCESS_REQUEST_STATUSES }).notNull().default('pending'),
    // First time this email asked for access.
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    // Last status transition (re-request, approve, reject).
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.email] })]
);

export type AccessRequest = typeof accessRequests.$inferSelect;

/**
 * User-defined labels for grouping projects. Each label belongs to the user who
 * created it (`owner`, the Better Auth email — same form as `projects.owner`),
 * so label namespaces are per-user: `name` is unique only within an owner
 * (callers normalize case/whitespace first). `color` is one of a fixed preset
 * (see src/common/constants/label.ts) and only tints the badge.
 */
export const labels = pgTable(
  'labels',
  {
    id: text('id').primaryKey().$defaultFn(generateLabelId),
    name: text('name').notNull(),
    color: text('color').notNull(),
    owner: text('owner').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('labels_owner_name_idx').on(table.owner, table.name),
    index('labels_owner_idx').on(table.owner),
  ]
);

/**
 * Many-to-many join between projects and labels. Composite PK makes a
 * (project, label) pair idempotent; both sides cascade so deleting a project or
 * a label drops its assignments without orphan rows.
 */
export const projectLabels = pgTable(
  'project_labels',
  {
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    labelId: text('label_id')
      .notNull()
      .references(() => labels.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.labelId] }),
    index('project_labels_label_id_idx').on(table.labelId),
  ]
);

export type Label = typeof labels.$inferSelect;
export type NewLabel = typeof labels.$inferInsert;

/**
 * Daily rollup of hosted-site traffic, one row per (project, day). The Go
 * site-server upserts into this asynchronously as it serves requests
 * (`INSERT ... ON CONFLICT (project_id, day) DO UPDATE SET requests = ... + EXCLUDED...`),
 * so the serving hot path never blocks on the dashboard DB.
 *
 * `projectId` is the project's immutable id (its object-store prefix). No FK to
 * `projects` on purpose: this is an independent append-only rollup, so a flush
 * can't fail because a project was deleted mid-batch. Stale rows for deleted
 * projects are harmless (and filtered out when joined for display).
 */
export const projectTraffic = pgTable(
  'project_traffic',
  {
    projectId: text('project_id').notNull(),
    day: date('day').notNull(),
    requests: bigint('requests', { mode: 'number' }).notNull().default(0),
    bytes: bigint('bytes', { mode: 'number' }).notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.day] }),
    index('project_traffic_day_idx').on(table.day),
  ]
);

export type ProjectTraffic = typeof projectTraffic.$inferSelect;

/**
 * Billing state for a user, mirrored from Stripe. One row per paying (or
 * formerly-paying) user, keyed by their lowercased WorkOS email — the same
 * identity `projects.owner` keys off, since there is no local users table.
 *
 * The row is created lazily on the user's first checkout (via
 * `getOrCreateStripeCustomer`) and kept in sync by the Stripe webhook. Users
 * with no row resolve to the Free plan. `planSlug` is the effective tier the
 * gate enforces; it is only set to a paid slug while `subscriptionStatus` is
 * active/trialing — a cancellation reverts it to `free`.
 */
export const subscriptions = pgTable('subscriptions', {
  // Lowercased WorkOS email — the billing identity (matches projects.owner).
  email: text('email').primaryKey(),
  // The WorkOS user id at the time of checkout, kept for reference/back-fill.
  workosUserId: text('workos_user_id'),
  // Stripe Customer id (cus_…), created lazily on first checkout. Unique so a
  // webhook can resolve the row from a customer id alone.
  stripeCustomerId: text('stripe_customer_id').unique(),
  // Effective tier the gate enforces. Defaults to 'free' (also the value a
  // cancelled/expired subscription reverts to). One of plan-limits' PLAN_SLUGS.
  planSlug: text('plan_slug').notNull().default('free'),
  // Raw Stripe subscription status ('active' | 'trialing' | 'past_due' | …),
  // null when the user has never subscribed.
  subscriptionStatus: text('subscription_status'),
  // Current Stripe subscription (sub_…) and the active price (price_…) on it.
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  stripePriceId: text('stripe_price_id'),
  // End of the paid period — when access lapses if not renewed.
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;

/** What a piece of feedback is about; drives the type selector and admin badge. */
export const FEEDBACK_TYPES = ['bug', 'idea', 'other'] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

/**
 * In-dashboard user feedback ("Send feedback" popover in the header). `owner`
 * is the submitter's WorkOS email, stamped server-side from the session — the
 * same identity key as `projects.owner` (no local users table to FK against).
 * `resolvedAt` null means the item is still open; admins set/clear it from the
 * /admin/feedback page. The length check mirrors the client's 4000-char cap so
 * a tampered request can't store an unbounded message.
 */
export const feedbacks = pgTable(
  'feedbacks',
  {
    id: text('id').primaryKey().$defaultFn(generateFeedbackId),
    owner: text('owner').notNull(),
    type: text('type', { enum: FEEDBACK_TYPES }).notNull(),
    message: text('message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('feedbacks_owner_idx').on(table.owner),
    index('feedbacks_created_at_idx').on(table.createdAt),
    check('feedbacks_message_length', sql`char_length(${table.message}) BETWEEN 1 AND 4000`),
  ]
);

export type Feedback = typeof feedbacks.$inferSelect;
export type NewFeedback = typeof feedbacks.$inferInsert;
