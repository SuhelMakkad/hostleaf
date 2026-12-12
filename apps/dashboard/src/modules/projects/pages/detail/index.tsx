'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@workspace/ui/components/button';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { ArrowLeft, ExternalLink, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import Link from 'next/link';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { CopyButton } from '@/modules/projects/components/copy-button';
import { EmojiPickerButton } from '@/modules/projects/components/emoji-picker-button';
import { formatRelativeTime } from '@/utils/format';
import { siteUrl } from '@/utils/site-url';
import { ChangeSubdomainDialog } from './components/change-subdomain-dialog';
import { DeleteProjectButton } from './components/delete-project-button';
import { FileList } from './components/file-list';
import { ProjectLabels } from './components/project-labels';
import { UploadDropzone } from './components/upload-dropzone';
import { VisibilitySettings } from './components/visibility-settings';

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const { data: project, isLoading } = useQuery(trpc.project.byId.queryOptions({ id: projectId }));

  const updateEmoji = useMutation(
    trpc.project.updateEmoji.mutationOptions({
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries(trpc.project.byId.queryFilter({ id: projectId })),
          queryClient.invalidateQueries(trpc.project.list.queryFilter()),
        ]),
      onError: (error) => toast.error(error.message),
    })
  );

  const url = project ? siteUrl(project.subdomain) : '';

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <Link
        href={routes.home}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        All projects
      </Link>

      {isLoading ? (
        <Skeleton className="mt-4 h-16 w-full max-w-md" />
      ) : !project ? (
        <div className="mt-8">
          <h1 className="text-lg font-semibold">Project not found</h1>
          <p className="text-sm text-muted-foreground">
            It may have been deleted.{' '}
            <Link href={routes.home} className="underline">
              Back to projects
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-2">
              <EmojiPickerButton
                value={project.emoji}
                onChange={(emoji) => updateEmoji.mutate({ id: project.id, emoji })}
                disabled={updateEmoji.isPending}
                size="icon-lg"
                className="mt-0.5 shrink-0 text-2xl"
                aria-label="Change project emoji"
              />
              <div className="min-w-0">
                <h1 className="truncate text-xl font-semibold">{project.name}</h1>
                <p className="text-sm text-muted-foreground">
                  {project.owner} · created {formatRelativeTime(project.createdAt)}
                </p>
                <div className="mt-2 flex items-center gap-1">
                  <a
                    href={url}
                    onClick={() => track('site_opened')}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-foreground/80 hover:text-foreground"
                  >
                    {url.replace(/^https?:\/\//, '')}
                  </a>
                  <CopyButton value={url} label="Copy URL" />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Change subdomain"
                    onClick={() => setRenaming(true)}
                  >
                    <Pencil />
                  </Button>
                </div>
                <div className="mt-3">
                  <ProjectLabels projectId={project.id} labels={project.labels} />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                render={<Link href={routes.projectEdit(project.id)} />}
              >
                <Pencil />
                Edit files
              </Button>
              <Button
                variant="outline"
                size="sm"
                render={
                  <a
                    href={url}
                    onClick={() => track('site_opened')}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                <ExternalLink />
                Open site
              </Button>
              <DeleteProjectButton project={project} />
            </div>
          </header>

          <section className="mt-8 space-y-3">
            <h2 className="text-sm font-medium">Visibility</h2>
            <VisibilitySettings project={project} />
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="text-sm font-medium">Upload</h2>
            <UploadDropzone projectId={projectId} />
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="text-sm font-medium">Files</h2>
            <FileList projectId={projectId} subdomain={project.subdomain} />
          </section>

          <ChangeSubdomainDialog project={project} open={renaming} onOpenChange={setRenaming} />
        </>
      )}
    </div>
  );
}
