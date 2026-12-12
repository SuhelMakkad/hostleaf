'use client';

import { Globe } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import type { Label, Project } from '@/server/db/schema';
import { formatRelativeTime } from '@/utils/format';
import { siteUrl } from '@/utils/site-url';
import { ProjectActionsMenu } from './project-actions-menu';
import { ProjectLabels } from './project-labels';

export function ProjectRow({ project }: { project: Project & { labels: Label[] } }) {
  const url = siteUrl(project.subdomain);

  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3 text-card-foreground shadow-xs transition-colors hover:border-foreground/20">
      <span className="shrink-0 text-lg leading-none" aria-hidden>
        {project.emoji ?? <Globe className="size-4 text-muted-foreground" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            href={routes.project(project.id)}
            className="truncate text-sm font-medium hover:underline"
          >
            {project.name}
          </Link>
          <ProjectLabels labels={project.labels} />
        </div>

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <div className="hidden min-w-0 items-center gap-1 sm:flex">
            <a
              href={url}
              onClick={() => track('site_opened')}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 truncate font-mono hover:text-foreground"
              title={url}
            >
              {url.replace(/^https?:\/\//, '')}
            </a>
          </div>
        </div>
      </div>

      <p className="hidden text-xs whitespace-nowrap text-muted-foreground md:block">
        {formatRelativeTime(project.createdAt)}
      </p>

      <ProjectActionsMenu project={project} />
    </div>
  );
}
