'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { useTRPC } from '@/components/providers/trpc';
import { ALL_PROJECTS, useRequestFilters } from '../hooks/use-request-filters';

/** Narrows the requests list to a single owned project (or all of them). */
export function ProjectFilterSelect({ className }: { className?: string }) {
  const trpc = useTRPC();
  const { data } = useQuery(trpc.project.list.queryOptions({}));
  const { project, setProject } = useRequestFilters();

  const projects = data?.items ?? [];
  const selectedName = projects.find((p) => p.id === project)?.name;

  return (
    <Select value={project} onValueChange={(v) => setProject(v as string)}>
      <SelectTrigger className={className ?? 'w-48'} aria-label="Filter by project">
        <SelectValue>
          {(value) => (value === ALL_PROJECTS ? 'All projects' : (selectedName ?? 'All projects'))}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_PROJECTS}>All projects</SelectItem>
        {projects.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            <span className="flex items-center gap-2">
              <span>{p.emoji ?? '📄'}</span>
              {p.name}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
