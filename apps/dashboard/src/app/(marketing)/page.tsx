import type { Metadata } from 'next';
import { LandingPage } from '@/modules/marketing';
import { getPageMetaData, SEO } from '@/utils/seo';

const title = 'Share static sites with a link';

export const metadata: Metadata = {
  ...getPageMetaData({ title, description: SEO.defaultDescription }),
  alternates: { canonical: '/' },
  openGraph: {
    url: '/',
    title: `${title} | ${SEO.siteName}`,
    description: SEO.defaultDescription,
  },
  twitter: {
    title: `${title} | ${SEO.siteName}`,
    description: SEO.defaultDescription,
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SEO.siteName,
  url: SEO.siteUrl,
  description: SEO.defaultDescription,
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <LandingPage />
    </>
  );
}
