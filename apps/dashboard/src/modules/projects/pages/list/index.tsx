'use client';

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@workspace/ui/components/empty';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { FolderGit2, SearchX } from 'lucide-react';
import { useEffect } from 'react';
import { SearchQueryBar } from '@/components/filters/search-query-bar';
import { env } from '@/utils/env';
import { LabelFilterSelect } from './components/label-filter-select';
import { NewProjectDialog } from './components/new-project-dialog';
import { ProjectCard } from './components/project-card';
import { ProjectRow } from './components/project-row';
import { ViewToggle } from './components/view-toggle';
import { useProjectListQuery } from './hooks/use-project-filters';
import { hydrateViewMode, useViewModeStore } from './store';

export function ProjectsListPage() {
  const { search, projects, isLoading, hasResults, isFiltered } = useProjectListQuery();
  const viewMode = useViewModeStore();

  // Load the persisted view mode after mount so the server and first client
  // render agree (the store defaults to 'grid' until this runs).
  useEffect(() => {
    hydrateViewMode();
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <header>
        <h1 className="text-xl font-semibold">Projects</h1>

        <p className="text-sm text-muted-foreground">
          Upload static files and share a{' '}
          <code className="text-xs">*.{env.NEXT_PUBLIC_SITE_HOST}</code> URL.
        </p>
      </header>

      {hasResults && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <SearchQueryBar placeholder="Search by name, owner, or id…" className="max-w-xs" />

          <LabelFilterSelect />

          <ViewToggle className="ms-auto" />

          <NewProjectDialog />
        </div>
      )}

      <div className="mt-6">
        {isLoading ? (
          viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-lg" />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          )
        ) : hasResults ? (
          viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {projects.map((project) => (
                <ProjectRow key={project.id} project={project} />
              ))}
            </div>
          )
        ) : isFiltered ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>No matching projects</EmptyTitle>
              <EmptyDescription>
                {search
                  ? `No projects match "${search}". Try a different search or label.`
                  : 'No projects match the selected label. Try a different filter.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderGit2 />
              </EmptyMedia>
              <EmptyTitle>No projects yet</EmptyTitle>
              <EmptyDescription>
                Create your first project to start hosting a static site.
              </EmptyDescription>
            </EmptyHeader>
            <NewProjectDialog />
          </Empty>
        )}
      </div>
    </div>
  );
}
