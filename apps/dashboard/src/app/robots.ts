import type { MetadataRoute } from 'next';
import { routes } from '@/constants/routes';
import { SEO } from '@/utils/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [routes.landing, routes.mcp],
        disallow: [
          routes.login,
          routes.signup,
          routes.home,
          routes.billing,
          routes.labels,
          routes.profile,
          routes.requests,
          routes.usage,
          routes.admin,
          '/api',
          '/auth',
          '/access',
          '/healthz',
          '/.well-known',
        ],
      },
    ],
    sitemap: `${SEO.siteUrl}/sitemap.xml`,
    host: SEO.siteUrl,
  };
}
