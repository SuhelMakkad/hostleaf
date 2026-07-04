import { AuthGuard } from '@/components/layout/auth-guard';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ noindex: true });

/**
 * Layout for the authenticated dashboard (sidebar + header chrome). `AuthGuard`
 * confirms a valid session client-side and redirects to /login otherwise;
 * `proxy.ts` is the fast optimistic edge check that runs first. `/login` and
 * `/signup` live outside this group and render bare.
 */
export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <DashboardLayout>{children}</DashboardLayout>
    </AuthGuard>
  );
}
