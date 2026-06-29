'use client';

import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@workspace/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@workspace/ui/components/table';
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { LabelBadge } from '@/modules/labels/components/label-badge';
import { siteUrl } from '@/utils/site-url';

/** Admin projects page: every hosted project with owner, labels, and a site link. */
export function AdminProjectsPage() {
  const trpc = useTRPC();
  const { data, isLoading } = useQuery(trpc.admin.listProjects.queryOptions({}));
  const projects = data?.items ?? [];

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Project</TableHead>
          <TableHead>Owner</TableHead>
          <TableHead>Labels</TableHead>
          <TableHead>Created</TableHead>
          <TableHead className="w-0">Site</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <TableRow key={i}>
              <TableCell colSpan={5}>
                <Skeleton className="h-8 w-full" />
              </TableCell>
            </TableRow>
          ))
        ) : projects.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
              No projects yet.
            </TableCell>
          </TableRow>
        ) : (
          projects.map((project) => (
            <TableRow key={project.id}>
              <TableCell>
                <Link
                  href={routes.project(project.id)}
                  className="flex items-center gap-2 font-medium hover:underline"
                >
                  {project.emoji && <span aria-hidden>{project.emoji}</span>}
                  {project.name}
                </Link>
                <div className="text-xs text-muted-foreground">{project.subdomain}</div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">{project.owner}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {project.labels.map((label) => (
                    <LabelBadge key={label.id} label={label} />
                  ))}
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {new Date(project.createdAt).toLocaleDateString()}
              </TableCell>
              <TableCell>
                <a
                  href={siteUrl(project.subdomain)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                >
                  Visit
                  <ExternalLink className="size-3.5" />
                </a>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
