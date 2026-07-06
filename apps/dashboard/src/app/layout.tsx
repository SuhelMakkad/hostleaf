import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { ColorThemeScript } from '@/components/providers/color-theme';
import { GlobalProviders } from '@/components/providers/global';
import './globals.css';
import { GoogleAnalytics } from '@next/third-parties/google';
import { GlobalScript } from '@/components/global-script';
import { cn } from '@/utils/cn';
import { env } from '@/utils/env';
import { SEO } from '@/utils/seo';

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
      {env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={env.NEXT_PUBLIC_GA_ID} />}
    </html>
  );
}
