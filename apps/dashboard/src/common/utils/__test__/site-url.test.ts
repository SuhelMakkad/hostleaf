import { describe, expect, it } from 'vitest';
import { siteUrl } from '@/utils/site-url';

// NEXT_PUBLIC_SITE_HOST is set to "localhost:8080" in vitest.config.ts, so the
// scheme resolves to http and the subdomain becomes the leading label.
describe('siteUrl', () => {
  it('builds an http subdomain URL for localhost hosts', () => {
    expect(siteUrl('my-checkout')).toBe('http://my-checkout.localhost:8080');
  });
});
