import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ColorThemeScript } from '@/components/providers/color-theme';
import { GlobalProviders } from '@/components/providers/global';
import './globals.css';
import { BRAND_NAME } from '@/constants/brand';
import { cn } from '@/utils/cn';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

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
      className={cn('h-full scroll-smooth font-sans antialiased', inter.variable)}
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
