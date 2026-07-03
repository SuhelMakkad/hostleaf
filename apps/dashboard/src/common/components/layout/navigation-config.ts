import type { LucideIcon } from 'lucide-react';
import { BarChart3, CreditCard, FolderGit2, Gauge, Inbox, Tags, UserRound } from 'lucide-react';
import { routes } from '@/constants/routes';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Patterns (exact, or `/*`-suffixed prefix) that mark this item active. */
  activePatterns: string[];
  /** When true, the item is only shown to users with the `admin` role. */
  adminOnly?: boolean;
}

export interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

/**
 * Static top-level navigation. Role-gating/feature-flags can be layered on
 * later (see cpg's navigation-config) — for now every item is always visible.
 */
export const navigationGroups: NavGroup[] = [
  {
    id: 'platform',
    title: 'Platform',
    items: [
      {
        id: 'projects',
        label: 'Projects',
        href: routes.home,
        icon: FolderGit2,
        activePatterns: [routes.home, '/projects/*'],
      },
      {
        id: 'labels',
        label: 'Labels',
        href: routes.labels,
        icon: Tags,
        activePatterns: [routes.labels, '/labels/*'],
      },
      {
        id: 'requests',
        label: 'Access requests',
        href: routes.requests,
        icon: Inbox,
        activePatterns: [routes.requests, '/requests/*'],
      },
      {
        id: 'admin',
        label: 'Admin',
        href: routes.admin,
        icon: Gauge,
        activePatterns: [routes.admin, '/admin/*'],
        adminOnly: true,
      },
    ],
  },
  {
    id: 'account',
    title: 'Account',
    items: [
      {
        id: 'billing',
        label: 'Billing',
        href: routes.billing,
        icon: CreditCard,
        activePatterns: [routes.billing, '/billing/*'],
      },
      {
        id: 'usage',
        label: 'Usage',
        href: routes.usage,
        icon: BarChart3,
        activePatterns: [routes.usage, '/usage/*'],
      },
      {
        id: 'profile',
        label: 'Profile',
        href: routes.profile,
        icon: UserRound,
        activePatterns: [routes.profile, '/profile/*'],
      },
    ],
  },
];
