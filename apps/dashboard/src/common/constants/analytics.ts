// Short-lived, host-only handoff from the OAuth callback to the first page.
// Carries only an outcome and an allowlisted provider, never session data.
// The production prefix prevents a hosted site from setting a parent-domain
// cookie that would look like a signup when a user visits the dashboard.
export const SECURE_AUTH_EVENT = process.env.NODE_ENV === 'production';
export const AUTH_EVENT_COOKIE = SECURE_AUTH_EVENT
  ? '__Host-hostleaf-auth-event'
  : 'hostleaf-auth-event';
