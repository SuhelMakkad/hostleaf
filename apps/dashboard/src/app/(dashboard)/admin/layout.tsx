import { AdminGuard } from '@/components/layout/admin-guard';
import { AdminNav } from '@/modules/admin/components/admin-nav';

/**
 * Shared chrome for the admin section: a single role gate (so each page doesn't
 * re-guard) plus the page title and tab sub-navigation. Sits inside the
 * dashboard group's `AuthGuard`, so a valid session already exists here.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <header className="mb-6">
          <h1 className="text-xl font-semibold">Admin</h1>
          <p className="text-sm text-muted-foreground">Monitor and manage the platform.</p>
        </header>
        <AdminNav />
        <div className="mt-6">{children}</div>
      </div>
    </AdminGuard>
  );
}
