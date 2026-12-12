'use client';

import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { ExternalLink, FolderOpen, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { DeleteProjectDialog } from '@/modules/projects/components/delete-project-dialog';
import type { Label, Project } from '@/server/db/schema';
import { siteUrl } from '@/utils/site-url';

/**
 * The per-project actions dropdown (manage, edit, open, delete) shared by the
 * grid card and the list row so both stay in sync. Owns the delete dialog state.
 */
export function ProjectActionsMenu({ project }: { project: Project & { labels: Label[] } }) {
  const [deleting, setDeleting] = useState(false);
  const url = siteUrl(project.subdomain);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label="Actions">
              <MoreVertical />
            </Button>
          }
        />
        <DropdownMenuContent align="start">
          <DropdownMenuItem render={<Link href={routes.project(project.id)} />}>
            <FolderOpen />
            Manage files
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href={routes.projectEdit(project.id)} />}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a href={url} onClick={() => track('site_opened')} target="_blank" rel="noreferrer" />
            }
          >
            <ExternalLink />
            Open site
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DeleteProjectDialog project={project} open={deleting} onOpenChange={setDeleting} />
    </>
  );
}
