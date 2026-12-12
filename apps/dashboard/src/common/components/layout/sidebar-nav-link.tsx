'use client';

import { SidebarMenuButton, SidebarMenuItem, useSidebar } from '@workspace/ui/components/sidebar';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActivePath } from '@/utils/nav-active';

interface SidebarNavLinkProps {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Patterns (exact, or `/*`-suffixed prefix) that mark this link active. Defaults to `[href]`. */
  activePatterns?: string[];
  /** Tooltip text shown in the icon-rail collapsed state. Defaults to `label`. */
  tooltip?: string;
  onClick?: () => void;
}

/**
 * A single sidebar link: icon + label, active-state highlighting, and closing
 * the mobile sidebar on click. Shared by the static nav groups and the
 * standalone conditional items (access requests, upgrade CTA) so the
 * SidebarMenuItem/SidebarMenuButton composition lives in one place.
 */
export function SidebarNavLink({
  href,
  label,
  icon: Icon,
  activePatterns,
  tooltip,
  onClick,
}: SidebarNavLinkProps) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        render={<Link href={href} />}
        isActive={isActivePath(pathname, activePatterns ?? [href])}
        tooltip={tooltip ?? label}
        onClick={() => {
          onClick?.();
          setOpenMobile(false);
        }}
      >
        <Icon />
        <span>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
