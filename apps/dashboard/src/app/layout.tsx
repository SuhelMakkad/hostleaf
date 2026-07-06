import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { GlobalScript } from '@/components/global-script';
import { ColorThemeScript } from '@/components/providers/color-theme';
import { GlobalProviders } from '@/components/providers/global';
import { cn } from '@/utils/cn';
import { SEO } from '@/utils/seo';
import './globals.css';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata: Metadata = {
  title: SEO.siteName,
  description: SEO.defaultDescription,
  metadataBase: new URL(SEO.siteUrl),
  keywords: [...SEO.keywords],
  openGraph: {
    type: 'website',
    siteName: SEO.siteName,
    locale: SEO.locale,
    title: SEO.siteName,
    description: SEO.defaultDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: SEO.siteName,
    description: SEO.defaultDescription,
  },
  robots: { index: true, follow: true },
  verification: {
    other: { 'facebook-domain-verification': 'bi2hnkjonnk1dayhueh868gwqm1605' },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        'h-full scroll-smooth font-sans antialiased',
        geistSans.variable,
        geistMono.variable
      )}
    >
      <head>
        <GlobalScript />
        <ColorThemeScript />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <GlobalProviders>{children}</GlobalProviders>
      </body>
    </html>
  );
}
