import { SidebarInset, SidebarProvider, SidebarTrigger } from '@workspace/ui/components/sidebar';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { FeedbackPopover } from '@/components/layout/feedback-popover';
import { LogoutButton } from '@/components/layout/logout-button';
import { WelcomeEvent } from '@/components/layout/welcome-event';
import { ModeToggle } from '@/components/theme-toggle';

/**
 * App shell: collapsible sidebar + sticky header (trigger + breadcrumbs) around
 * the routed page content. Wraps every page via the root layout.
 */
export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <WelcomeEvent />
      <AppSidebar />
      <SidebarInset className="min-h-dvh">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Breadcrumbs />
          <div className="ml-auto flex items-center">
            <FeedbackPopover />
            <ModeToggle />
            <LogoutButton />
          </div>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
