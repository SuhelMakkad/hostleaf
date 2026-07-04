import { Metadata } from 'next';
import { BRAND_NAME } from '@/constants/brand';
import { env } from '@/utils/env';

export const SITE_URL = env.APP_URL.replace(/\/+$/, '');

export const SEO = {
  siteName: BRAND_NAME,
  siteUrl: SITE_URL,
  tagline: 'Share static sites with a link',
  defaultDescription:
    'Drop an HTML file or folder and Hostleaf gives your team a shareable URL in seconds. Public, private, or invite-only.',
  keywords: [
    'static site hosting',
    'share static sites',
    'HTML file sharing',
    'demo hosting',
    'custom subdomains',
    'MCP static hosting',
  ],
  locale: 'en_US',
} as const;

type PageMetaDataOptions = {
  title?: string;
  description?: string;
  /** Keep the page out of search indexes (e.g. authenticated or pre-auth pages). */
  noindex?: boolean;
};

export const getPageMetaData = (options: PageMetaDataOptions = {}): Metadata => ({
  title: options.title ? `${options.title} | ${BRAND_NAME}` : BRAND_NAME,
  ...(options.description ? { description: options.description } : {}),
  ...(options.noindex ? { robots: { index: false, follow: false } } : {}),
});
