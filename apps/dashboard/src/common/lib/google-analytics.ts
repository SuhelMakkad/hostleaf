import { BRAND_NAME } from '@/constants/brand';
import { routes } from '@/constants/routes';
import type { PlanSlug } from '@/lib/plan-limits';
import { env } from '@/utils/env';

// Keep page dimensions stable across projects. In particular, never send the
// editor's ?path, project search, OAuth redirects or a user-provided title.
const titles = new Map<string, string>([
  [routes.landing, 'Share static sites with a link'],
  [routes.mcp, 'MCP server'],
  [routes.login, 'Sign in'],
  [routes.signup, 'Create an account'],
  [routes.home, 'Projects'],
  [routes.billing, 'Billing'],
  [routes.usage, 'Usage'],
  [routes.profile, 'Profile'],
  [routes.labels, 'Labels'],
  [routes.requests, 'Access requests'],
  [routes.admin, 'Admin'],
  [routes.adminFeedback, 'Admin · Feedback'],
  [routes.adminUsers, 'Admin · Users'],
  [routes.adminProjects, 'Admin · Projects'],
  [routes.project(':id'), 'Project details'],
  [routes.projectEdit(':id'), 'Edit project'],
]);

function pagePath(pathname: string): string {
  const path = pathname.replace(/^\/projects\/[^/]+(?=\/|$)/, '/projects/:id');
  return titles.has(path) ? path : '/other';
}

function initialReferrer(): string {
  if (!document.referrer) return '';
  let url: URL;
  try {
    url = new URL(document.referrer);
  } catch {
    return '';
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
  if (url.origin === location.origin) return url.origin + pagePath(url.pathname);
  // A hosted project's subdomain can be a customer-provided name, regardless of port.
  const siteHost = env.NEXT_PUBLIC_SITE_HOST.split(':')[0].toLowerCase();
  const hostname = url.hostname.replace(/\.$/, '');
  if (hostname.endsWith(`.${siteHost}`)) return '';
  // Keep a payment or login redirect from becoming the acquisition source.
  if (
    hostname === 'checkout.stripe.com' ||
    hostname === 'billing.stripe.com' ||
    hostname === 'api.workos.com' ||
    hostname.endsWith('.authkit.app')
  )
    return '';
  return url.origin;
}

function pageLocation(path: string, initial: boolean): string {
  const url = new URL(path, location.origin);
  if (initial) {
    // Only accept short campaign labels, never arbitrary query parameters.
    const query = new URLSearchParams(location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_id']) {
      const value = query.get(key);
      if (value && /^[a-z0-9][a-z0-9 _-]{0,63}$/i.test(value)) url.searchParams.set(key, value);
    }
  }
  return url.href;
}

// gtag.js consumes IArguments entries, including commands queued before the
// asynchronous script arrives. It must see config before any conversion.
function gtag(..._args: unknown[]) {
  const browser = window as Window & { dataLayer?: unknown[] };
  // eslint-disable-next-line prefer-rest-params -- the Google tag requires an arguments object
  (browser.dataLayer ??= []).push(arguments);
}

function contentGroup(path: string) {
  if (path.startsWith('/admin')) return 'admin';
  if (path === routes.landing || path === routes.mcp) return 'marketing';
  if (path === routes.login || path === routes.signup) return 'auth';
  return 'dashboard';
}

let previous: { pathname: string; location: string; fields: Record<string, string> } | undefined;
let accountPlan: PlanSlug | undefined;

export function setAnalyticsPlan(plan: PlanSlug | undefined) {
  accountPlan = plan;
}

function updatePage(id: string, pathname: string) {
  if (previous?.pathname === pathname) return previous.fields;
  const path = pagePath(pathname);
  const initial = !previous;
  const fields = {
    page_location: pageLocation(path, initial),
    page_title: `${titles.get(path) ?? 'Other'} | ${BRAND_NAME}`,
    page_referrer: previous?.location ?? initialReferrer(),
    content_group: contentGroup(path),
  };
  if (initial) gtag('js', new Date());
  gtag('set', fields);
  // Customer projects run their own JavaScript on sibling subdomains.
  if (initial) gtag('config', id, { send_page_view: false, cookie_domain: 'none' });
  // GA's history listener is independent of send_page_view. Only take over
  // client navigations once history events are disabled in the web stream.
  if (initial || env.NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS) {
    gtag('event', 'page_view', fields);
  }
  previous = { pathname, location: location.origin + path, fields };
  return fields;
}

export function sendAnalytics(event?: string, params?: object) {
  const id = env.NEXT_PUBLIC_GA_ID;
  if (!id || typeof window === 'undefined') return;
  try {
    const fields = updatePage(id, location.pathname);
    if (!event) return;
    const payload: Record<string, unknown> = { ...fields };
    if (accountPlan && fields.content_group === 'dashboard') payload.account_plan = accountPlan;
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined) payload[key] = typeof value === 'boolean' ? String(value) : value;
    }
    gtag('event', event, payload);
  } catch {
    // A blocked or broken tag must never interrupt auth, publishing or checkout.
  }
}
