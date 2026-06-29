import { TRPCError } from '@trpc/server';
import type { FeatureGateCause } from '@/lib/feature-gate';
import {
  formatBytes,
  MINIMUM_PAID_PLAN,
  minimumPlanFor,
  PLAN_LABELS,
  type PlanLimits,
} from '@/lib/plan-limits';
import type { Visibility } from '@/server/db/schema';

// The gate failure shape lives in @/lib/feature-gate (client-safe). Each failure
// is carried as the TRPCError `cause`; the errorFormatter copies it onto the
// error data so the client can open a single upgrade dialog for any limit.
export { featureGateCauseOf, type FeatureGateCause, type FeatureKey } from '@/lib/feature-gate';

export class FeatureGateError extends TRPCError {
  readonly featureGate: FeatureGateCause;

  // `minimumPlan` defaults to the first paid tier (projects/file/storage all
  // unlock there); callers gating a higher-tier feature pass it explicitly.
  constructor(
    detail: Omit<FeatureGateCause, 'kind' | 'minimumPlan'> & {
      minimumPlan?: FeatureGateCause['minimumPlan'];
    }
  ) {
    const { minimumPlan = MINIMUM_PAID_PLAN, ...rest } = detail;
    const cause: FeatureGateCause = { kind: 'FEATURE_GATE', minimumPlan, ...rest };
    super({ code: 'FORBIDDEN', message: messageFor(cause), cause });
    this.featureGate = cause;
  }
}

const messageFor = (cause: FeatureGateCause): string => {
  const upgradeTo = PLAN_LABELS[cause.minimumPlan];
  switch (cause.feature) {
    case 'projects':
      return `You've reached your ${cause.limit}-project limit. Upgrade to ${upgradeTo} for more.`;
    case 'max_file_size':
      return `Files must be ${cause.limit} or smaller on your plan. Upgrade to ${upgradeTo} for larger files.`;
    case 'total_storage':
      return `You're out of storage (${cause.limit} included). Remove files or upgrade to ${upgradeTo}.`;
    case 'visibility':
      return cause.current === 'shared'
        ? `Shared sites are a ${upgradeTo} feature. Upgrade to share with specific people.`
        : `Private sites are a ${upgradeTo} feature. Upgrade to change visibility.`;
    case 'subdomain':
      return cause.current === 'rename'
        ? `Renaming your subdomain is a ${upgradeTo} feature. Upgrade to change your URL.`
        : `Choosing a custom subdomain is a ${upgradeTo} feature. Upgrade to customize your URL.`;
  }
};

// -- assertions (pure; callers supply the current counts) --------------------

// `current + 1 > limit` blocks only *new* creations, so a user who downgrades
// keeps everything they already have — they just can't add more until under the
// cap. null limit = unlimited.
export const assertProjectCount = (currentCount: number, limits: PlanLimits): void => {
  if (limits.projects === null) return;
  if (currentCount + 1 > limits.projects) {
    throw new FeatureGateError({
      feature: 'projects',
      current: currentCount,
      limit: limits.projects,
    });
  }
};

export const assertFileSizeAllowed = (sizeBytes: number, limits: PlanLimits): void => {
  if (sizeBytes > limits.maxFileSizeBytes) {
    throw new FeatureGateError({
      feature: 'max_file_size',
      current: sizeBytes,
      limit: formatBytes(limits.maxFileSizeBytes),
    });
  }
};

export const assertStorageHeadroom = (
  currentUsedBytes: number,
  addedBytes: number,
  limits: PlanLimits
): void => {
  if (currentUsedBytes + addedBytes > limits.totalStorageBytes) {
    throw new FeatureGateError({
      feature: 'total_storage',
      current: currentUsedBytes,
      limit: formatBytes(limits.totalStorageBytes),
    });
  }
};

// Free is public-only; private unlocks at Standard, shared at Pro. Each tier is
// gated independently so the upgrade target points at the right plan.
export const assertVisibilityAllowed = (visibility: Visibility, limits: PlanLimits): void => {
  if (visibility === 'private' && !limits.allowPrivateVisibility) {
    throw new FeatureGateError({
      feature: 'visibility',
      current: 'private',
      limit: 'public',
      minimumPlan: minimumPlanFor((l) => l.allowPrivateVisibility),
    });
  }
  if (visibility === 'shared' && !limits.allowSharedVisibility) {
    throw new FeatureGateError({
      feature: 'visibility',
      current: 'shared',
      limit: 'public',
      minimumPlan: minimumPlanFor((l) => l.allowSharedVisibility),
    });
  }
};

/** Choosing a custom subdomain at create time (Free gets the auto id). */
export const assertCanChooseSubdomain = (limits: PlanLimits): void => {
  if (!limits.canChooseSubdomain) {
    throw new FeatureGateError({
      feature: 'subdomain',
      current: 'custom',
      limit: null,
      minimumPlan: minimumPlanFor((l) => l.canChooseSubdomain),
    });
  }
};

/** Renaming an existing project's subdomain — a step above choosing one (Pro). */
export const assertCanRenameSubdomain = (limits: PlanLimits): void => {
  if (!limits.canRenameSubdomain) {
    throw new FeatureGateError({
      feature: 'subdomain',
      current: 'rename',
      limit: null,
      minimumPlan: minimumPlanFor((l) => l.canRenameSubdomain),
    });
  }
};
