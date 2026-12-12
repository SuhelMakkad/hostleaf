import type { FeatureKey } from '@/lib/feature-gate';
import { sendAnalytics } from '@/lib/google-analytics';
import type { PlanSlug } from '@/lib/plan-limits';
import type { PaidPlan } from '@/lib/pricing-features';
import type { FeedbackType, Visibility } from '@/server/db/schema';
import type { BillingCadence } from '@/server/features/billing/catalog';

type Provider = 'google' | 'github';
type Checkout = { plan: PaidPlan; cadence: BillingCadence };
type Upload = { upload_method: 'drop' | 'files' | 'folder'; has_zip: boolean };
type MarketingClick = {
  placement: 'header' | 'hero' | 'pricing' | 'closing' | 'footer';
  destination: 'signup' | 'login' | 'pricing' | 'features' | 'mcp';
  plan?: PlanSlug;
};

// Only categorical labels and measurements belong here. Do not pass through
// mutation inputs, errors, URLs, project IDs, file paths or user-entered text.
type Events = {
  marketing_cta_clicked: MarketingClick;
  pricing_viewed: undefined;
  mcp_setup_copied: { agent: 'claude-code' | 'cursor' | 'codex' | 'other' };
  login_started: { provider: Provider; method: Provider };
  login_failed: undefined;
  sign_up: { method: Provider | 'social' };
  login: { method: Provider | 'social' };
  project_create_opened: undefined;
  project_create_started: undefined;
  project_create_failed: undefined;
  project_created: { subdomain_type: 'custom' | 'generated' };
  project_deleted: undefined;
  subdomain_changed: undefined;
  upload_started: Upload;
  upload_failed: Upload & { failure_stage: 'read' | 'expand' | 'prepare' | 'transfer' };
  site_published: Upload & { file_count: number; has_index: boolean; duration_ms: number };
  homepage_published: { publish_method: 'upload' | 'editor' };
  site_opened: undefined;
  site_url_copied: undefined;
  file_saved: { file_action: 'create' | 'update'; is_index: boolean };
  file_save_failed: undefined;
  file_renamed: undefined;
  file_deleted: undefined;
  visibility_changed: { visibility: Visibility };
  share_added: undefined;
  share_removed: undefined;
  access_request_approved: undefined;
  access_request_rejected: undefined;
  upgrade_prompt_viewed: { feature: FeatureKey; minimum_plan: PlanSlug };
  upgrade_clicked: {
    placement: 'sidebar' | 'usage' | 'visibility' | 'create' | 'rename' | 'dialog';
    feature?: FeatureKey;
  };
  checkout_started: Checkout;
  checkout_failed: Checkout;
  checkout_cancelled: undefined;
  checkout_completed: Checkout;
  billing_portal_opened: undefined;
  feedback_submitted: { type: FeedbackType };
  label_created: undefined;
  label_deleted: undefined;
  label_assigned: undefined;
  label_unassigned: undefined;
};

type EventArgs = {
  [Name in keyof Events]: Events[Name] extends undefined
    ? [name: Name]
    : [name: Name, params: Events[Name]];
}[keyof Events];

export function track(...[event, params]: EventArgs) {
  sendAnalytics(event, params);
  // One activation milestone for both ways of publishing a project's homepage.
  if (event === 'site_published' && params.has_index) {
    track('homepage_published', { publish_method: 'upload' });
  }
  if (event === 'file_saved' && params.is_index) {
    track('homepage_published', { publish_method: 'editor' });
  }
}

function checkoutItem({ plan, cadence }: Checkout) {
  return { item_id: `${plan}_${cadence}`, item_name: plan, item_variant: cadence, quantity: 1 };
}

export function trackCheckoutStarted(plan: PaidPlan, cadence: BillingCadence) {
  const selection = { plan, cadence };
  track('checkout_started', selection);
  sendAnalytics('begin_checkout', { ...selection, items: [checkoutItem(selection)] });
}

export function trackCheckoutCompleted(
  checkout: Checkout & { transactionId: string; value: number | null; currency: string | null }
) {
  const { plan, cadence, transactionId, value, currency } = checkout;
  track('checkout_completed', { plan, cadence });
  if (value === null || !currency) return;
  sendAnalytics('purchase', {
    transaction_id: transactionId,
    value,
    currency,
    plan,
    cadence,
    items: [{ ...checkoutItem(checkout), price: value }],
  });
}
