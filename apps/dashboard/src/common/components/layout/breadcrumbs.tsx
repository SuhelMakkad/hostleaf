'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@workspace/ui/components/breadcrumb';
import { Fragment } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';

interface Crumb {
  label: string;
  href?: string;
}

/** Derives breadcrumb entries from the current path (and project name). */
function useCrumbs(): Crumb[] {
  const pathname = usePathname();
  const trpc = useTRPC();
  const segments = pathname.split('/').filter(Boolean);

  const projectId = segments[0] === 'projects' && segments[1] ? segments[1] : null;

  const { data: project } = useQuery({
    ...trpc.project.byId.queryOptions({ id: projectId ?? '' }),
    enabled: projectId != null,
  });

  if (projectId) {
    return [{ label: 'Projects', href: routes.home }, { label: project?.name ?? 'Project' }];
  }
  if (segments[0] === 'labels') {
    return [{ label: 'Labels' }];
  }
  return [{ label: 'Projects' }];
}

export function Breadcrumbs() {
  const crumbs = useCrumbs();

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {isLast || !crumb.href ? (
                  <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link href={crumb.href} />}>{crumb.label}</BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
