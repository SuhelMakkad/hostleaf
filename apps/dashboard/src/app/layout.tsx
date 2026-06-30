import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { ColorThemeScript } from '@/components/providers/color-theme';
import { GlobalProviders } from '@/components/providers/global';
import './globals.css';
import { BRAND_NAME } from '@/constants/brand';
import { cn } from '@/utils/cn';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: 'Static site hosting.',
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
        <ColorThemeScript />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <GlobalProviders>{children}</GlobalProviders>
      </body>
    </html>
  );
}
