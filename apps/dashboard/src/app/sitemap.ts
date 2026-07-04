import type { MetadataRoute } from 'next';
import { routes } from '@/constants/routes';
import { SEO } from '@/utils/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SEO.siteUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${SEO.siteUrl}${routes.mcp}`, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
