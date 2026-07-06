import { sendGAEvent } from '@next/third-parties/google';
import { metaPixelTrack } from '@/lib/meta-pixel';
import { env } from '@/utils/env';

/**
 * Named GA4 event helpers, kept in one place so the event taxonomy is
 * reviewable without hunting through every component. `sendGAEvent` no-ops
 * with a console warning when GA hasn't loaded (e.g. NEXT_PUBLIC_GA_ID unset
 * in local dev), so these are safe to call unconditionally.
 */

function track(event: string, params?: Record<string, string | number | boolean>): void {
  if (!env.NEXT_PUBLIC_GA_ID) return;

  sendGAEvent('event', event, params ?? {});
}

export function trackLoginStarted(provider: 'google' | 'github'): void {
  track('login_started', { provider });
}

export function trackSignUp(): void {
  track('sign_up');
  // Signup is also the Meta ads conversion event campaigns optimize toward.
  metaPixelTrack('CompleteRegistration');
}

export function trackProjectCreated(projectId: string): void {
  track('project_created', { project_id: projectId });
}

export function trackProjectDeleted(projectId: string): void {
  track('project_deleted', { project_id: projectId });
}

export function trackSitePublished(projectId: string, fileCount: number): void {
  track('site_published', { project_id: projectId, file_count: fileCount });
}

export function trackVisibilityChanged(projectId: string, visibility: string): void {
  track('visibility_changed', { project_id: projectId, visibility });
}

export function trackShareAdded(projectId: string): void {
  track('share_added', { project_id: projectId });
}

export function trackShareRemoved(projectId: string): void {
  track('share_removed', { project_id: projectId });
}

export function trackAccessRequestApproved(projectId: string): void {
  track('access_request_approved', { project_id: projectId });
}

export function trackAccessRequestRejected(projectId: string): void {
  track('access_request_rejected', { project_id: projectId });
}

export function trackCheckoutStarted(plan: string, cadence: string): void {
  track('checkout_started', { plan, cadence });
}

export function trackBillingPortalOpened(): void {
  track('billing_portal_opened');
}

export function trackCheckoutCompleted(): void {
  track('checkout_completed');
}

export function trackCheckoutCancelled(): void {
  track('checkout_cancelled');
}

export function trackFeedbackSubmitted(type: string): void {
  track('feedback_submitted', { type });
}

export function trackLabelCreated(): void {
  track('label_created');
}
