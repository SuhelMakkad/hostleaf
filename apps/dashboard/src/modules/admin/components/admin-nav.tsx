'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { routes } from '@/constants/routes';
import { cn } from '@/utils/cn';

const TABS = [
  { href: routes.admin, label: 'Overview' },
  { href: routes.adminUsers, label: 'Users' },
  { href: routes.adminProjects, label: 'Projects' },
  { href: routes.adminFeedback, label: 'Feedback' },
] as const;

/** Tab-style sub-navigation for the admin section (links, not stateful tabs). */
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="-mb-px flex gap-1 border-b" aria-label="Admin sections">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
