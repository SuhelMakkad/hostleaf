import { PropsWithChildren, Suspense } from 'react';
import type { Metadata } from 'next';
import { mcpPage } from '@/modules/marketing/pages/mcp/content';
import { getPageMetaData, SEO } from '@/utils/seo';

export const metadata: Metadata = {
  ...getPageMetaData({ title: mcpPage.title, description: mcpPage.subtitle }),
  alternates: { canonical: '/mcp' },
  openGraph: {
    url: '/mcp',
    title: `${mcpPage.title} | ${SEO.siteName}`,
    description: mcpPage.subtitle,
  },
  twitter: {
    title: `${mcpPage.title} | ${SEO.siteName}`,
    description: mcpPage.subtitle,
  },
};

const MCPLayout = ({ children }: PropsWithChildren) => {
  return <Suspense>{children}</Suspense>;
};

export default MCPLayout;
