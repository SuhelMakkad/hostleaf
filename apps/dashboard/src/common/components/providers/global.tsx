import { Toaster } from '@workspace/ui/components/sonner';
import { TooltipProvider } from '@workspace/ui/components/tooltip';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import NextTopLoader from 'nextjs-toploader';
import { FaviconSwitcher } from '@/components/favicon-switcher';
import { UpgradeGateDialog } from '@/components/upgrade-gate-dialog';
import { ColorThemeProvider } from './color-theme';
import { ThemeProvider } from './theme';
import { TRPCReactProvider } from './trpc';

export const GlobalProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <TRPCReactProvider>
      <ThemeProvider>
        <ColorThemeProvider>
          <FaviconSwitcher />
          <NuqsAdapter>
            <TooltipProvider>
              <Toaster />
              <UpgradeGateDialog />

              <NextTopLoader showSpinner={false} color="var(--accent)" />
              {children}
            </TooltipProvider>
          </NuqsAdapter>
        </ColorThemeProvider>
      </ThemeProvider>
    </TRPCReactProvider>
  );
};
