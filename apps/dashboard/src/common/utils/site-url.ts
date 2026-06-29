import { env } from '@/utils/env';

/**
 * Public URL where a project's hosted site is served. Each project gets its
 * own subdomain (`<subdomain>.<host>`) so uploaded JS is origin-isolated — see
 * PRD §8. The subdomain is user-chosen (or a random id) and may be renamed; the
 * site-server resolves it back to the project's immutable storage prefix.
 *
 *   - local:      http://<subdomain>.localhost:8080
 *   - staging:    https://<subdomain>.previews-staging.hostleaf.cloud
 *   - production: https://<subdomain>.previews.hostleaf.cloud
 *
 * `*.localhost` resolves to 127.0.0.1 in modern browsers with zero setup, so
 * the same subdomain model works locally against the site-server container.
 */
export function siteUrl(subdomain: string): string {
  const host = env.NEXT_PUBLIC_SITE_HOST;
  const scheme = host.startsWith('localhost') ? 'http' : 'https';
  return `${scheme}://${subdomain}.${host}`;
}
