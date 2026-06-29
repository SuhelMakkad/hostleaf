import { Toaster } from '@workspace/ui/components/sonner';
import { TooltipProvider } from '@workspace/ui/components/tooltip';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import NextTopLoader from 'nextjs-toploader';
import { ColorThemeProvider } from './color-theme';
import { ThemeProvider } from './theme';
import { TRPCReactProvider } from './trpc';

export const GlobalProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <TRPCReactProvider>
      <ThemeProvider>
        <ColorThemeProvider>
          <NuqsAdapter>
            <TooltipProvider>
              <Toaster />

              <NextTopLoader showSpinner={false} color="var(--accent)" />
              {children}
            </TooltipProvider>
          </NuqsAdapter>
        </ColorThemeProvider>
      </ThemeProvider>
    </TRPCReactProvider>
  );
};
