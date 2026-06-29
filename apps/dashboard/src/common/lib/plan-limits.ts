// Subscription tier limits — the single source of truth for both server-side
// enforcement (the gate, see src/server/features/billing/gate.ts) and the
// customer-facing pricing copy (pricing-features.ts). The gate and the UI read
// the same numbers, so they can never drift.
//
// Identity note: Hostleaf has no local users table — billing is keyed off the
// WorkOS user's email (see src/server/db/schema.ts). A plan is resolved per
// request from the `subscriptions` table and the matching limits looked up here.

export const PLAN_SLUGS = ['free', 'standard', 'pro'] as const;
export type PlanSlug = (typeof PLAN_SLUGS)[number];

export const isPlanSlug = (value: string): value is PlanSlug =>
  (PLAN_SLUGS as readonly string[]).includes(value);

const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;

export type PlanLimits = {
  /** Max projects a user may own. null = unlimited; finite = hard cap. */
  projects: number | null;
  /** Largest single uploaded/edited file, in bytes. */
  maxFileSizeBytes: number;
  /** Total bytes a user may store across all their projects. */
  totalStorageBytes: number;
  /** Whether `private` visibility is allowed (Free is public-only). */
  allowPrivateVisibility: boolean;
  /** Whether `shared` (invite specific people) visibility is allowed. A step
   * above private — Pro-only. */
  allowSharedVisibility: boolean;
  /** Whether the user may choose a custom subdomain when creating a project
   * (Free gets the auto-generated project id). */
  canChooseSubdomain: boolean;
  /** Whether the user may rename an existing project's subdomain later. A step
   * above choosing one at create — Pro-only. */
  canRenameSubdomain: boolean;
};

export const PLAN_LIMITS: Record<PlanSlug, PlanLimits> = {
  free: {
    projects: 3,
    maxFileSizeBytes: 5 * MB,
    totalStorageBytes: 100 * MB,
    allowPrivateVisibility: false,
    allowSharedVisibility: false,
    canChooseSubdomain: false,
    canRenameSubdomain: false,
  },
  standard: {
    projects: 25,
    maxFileSizeBytes: 25 * MB,
    totalStorageBytes: 5 * GB,
    allowPrivateVisibility: true,
    allowSharedVisibility: false,
    canChooseSubdomain: true,
    canRenameSubdomain: false,
  },
  pro: {
    projects: null,
    maxFileSizeBytes: 50 * MB,
    totalStorageBytes: 50 * GB,
    allowPrivateVisibility: true,
    allowSharedVisibility: true,
    canChooseSubdomain: true,
    canRenameSubdomain: true,
  },
};

// Pro is the absolute upper bound — used as the hard cap for input validation
// (zod schemas) so a tampered request can never exceed any plan's ceiling. The
// per-plan gate enforces the actual tier number on top of this.
export const MAX_FILE_SIZE_HARD_CAP = PLAN_LIMITS.pro.maxFileSizeBytes;

export const PLAN_LABELS: Record<PlanSlug, string> = {
  free: 'Free',
  standard: 'Standard',
  pro: 'Pro',
};

// The smallest paid plan that unlocks anything beyond Free. Used as the default
// "Upgrade to X" target for limits that unlock at the first paid tier (projects,
// file size, storage).
export const MINIMUM_PAID_PLAN: PlanSlug = 'standard';

// The cheapest plan whose limits satisfy `granted` — i.e. the tier a user must
// reach to unlock a given capability. Drives per-feature "Upgrade to X" copy so
// the gate message tracks PLAN_LIMITS even when a feature moves between tiers
// (e.g. shared visibility / subdomain rename are Pro-only). Falls back to the
// top plan if nothing grants it.
export const minimumPlanFor = (granted: (limits: PlanLimits) => boolean): PlanSlug =>
  PLAN_SLUGS.find((slug) => granted(PLAN_LIMITS[slug])) ?? PLAN_SLUGS[PLAN_SLUGS.length - 1];

// --- display helpers (used by pricing UI + upgrade dialog) ------------------

export const formatCount = (n: number | null, unlimitedLabel = 'Unlimited'): string =>
  n === null ? unlimitedLabel : n.toLocaleString();

export const formatBytes = (bytes: number): string => {
  if (bytes >= GB) return `${Math.round(bytes / GB)} GB`;
  if (bytes >= MB) return `${Math.round(bytes / MB)} MB`;
  if (bytes >= KB) return `${Math.round(bytes / KB)} KB`;
  return `${bytes} B`;
};
