'use client';

import { Globe } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { CopyButton } from '@/modules/projects/components/copy-button';
import type { Label, Project } from '@/server/db/schema';
import { cn } from '@/utils/cn';
import { formatRelativeTime } from '@/utils/format';
import { siteUrl } from '@/utils/site-url';
import { ProjectActionsMenu } from './project-actions-menu';
import { ProjectLabels } from './project-labels';

export function ProjectCard({ project }: { project: Project & { labels: Label[] } }) {
  const url = siteUrl(project.subdomain);

  return (
    <div className="flex flex-col rounded-lg border bg-card p-4 text-card-foreground shadow-xs transition-colors hover:border-foreground/20">
      <div className="flex items-start justify-between gap-2">
        <Link
          href={routes.project(project.id)}
          className="flex min-w-0 flex-1 items-center gap-2 font-medium hover:underline"
        >
          <span className="shrink-0 text-lg leading-none" aria-hidden>
            {project.emoji ?? <Globe className="size-4 text-muted-foreground" />}
          </span>
          <span className="block truncate">{project.name}</span>
        </Link>
        <ProjectActionsMenu project={project} />
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        <ProjectLabels labels={project.labels} />
      </div>

      <div className="mt-3 flex items-center gap-1">
        <a
          href={url}
          onClick={() => track('site_opened')}
          target="_blank"
          rel="noreferrer"
          className={cn(
            'min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground hover:text-foreground'
          )}
          title={url}
        >
          {url.replace(/^https?:\/\//, '')}
        </a>
        <CopyButton value={url} label="Copy URL" />
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Created {formatRelativeTime(project.createdAt)}
      </p>
    </div>
  );
}
