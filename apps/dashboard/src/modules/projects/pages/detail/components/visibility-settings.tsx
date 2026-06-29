'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, Lock, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { Button } from '@workspace/ui/components/button';
import { Field, FieldLabel } from '@workspace/ui/components/field';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import type { Visibility } from '@/server/db/schema';

const OPTIONS: { value: Visibility; label: string; icon: typeof Globe; hint: string }[] = [
  {
    value: 'public',
    label: 'Public',
    icon: Globe,
    hint: 'Anyone who can reach the link can view.',
  },
  {
    value: 'private',
    label: 'Private',
    icon: Lock,
    hint: 'Any signed-in user can view.',
  },
  {
    value: 'shared',
    label: 'Shared',
    icon: Users,
    hint: 'Only you and the people you add below can view.',
  },
];

export function VisibilitySettings({
  project,
}: {
  project: { id: string; visibility: Visibility };
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const setVisibility = useMutation(
    trpc.project.setVisibility.mutationOptions({
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries(trpc.project.byId.queryFilter({ id: project.id })),
          queryClient.invalidateQueries(trpc.project.list.queryFilter()),
        ]),
      onError: (error) => toast.error(error.message),
    })
  );

  const active = OPTIONS.find((o) => o.value === project.visibility) ?? OPTIONS[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={project.visibility}
          onValueChange={(v) =>
            v && v !== project.visibility
              ? setVisibility.mutate({ id: project.id, visibility: v as Visibility })
              : undefined
          }
        >
          <SelectTrigger
            className="w-44"
            aria-label="Site visibility"
            disabled={setVisibility.isPending}
          >
            <SelectValue className="capitalize" />
          </SelectTrigger>
          <SelectContent>
            {OPTIONS.map(({ value, label, icon: Icon }) => (
              <SelectItem key={value} value={value}>
                <span className="flex items-center gap-2">
                  <Icon className="size-3.5" />
                  {label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{active.hint}</p>
      </div>

      {project.visibility === 'shared' && <ShareList projectId={project.id} />}
    </div>
  );
}

function ShareList({ projectId }: { projectId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');

  const sharesQuery = useQuery(trpc.project.listShares.queryOptions({ id: projectId }));
  const invalidate = () =>
    queryClient.invalidateQueries(trpc.project.listShares.queryFilter({ id: projectId }));

  const addShare = useMutation(
    trpc.project.addShare.mutationOptions({
      onSuccess: async () => {
        setEmail('');
        await invalidate();
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const removeShare = useMutation(
    trpc.project.removeShare.mutationOptions({
      onSuccess: invalidate,
      onError: (error) => toast.error(error.message),
    })
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!value) return;
    addShare.mutate({ id: projectId, email: value });
  };

  const shares = sharesQuery.data ?? [];

  return (
    <div className="max-w-md space-y-3 rounded-md border border-border/60 p-4">
      <form onSubmit={submit} className="flex items-end gap-2">
        <Field className="flex-1">
          <FieldLabel htmlFor="share-email">Share with</FieldLabel>
          <Input
            id="share-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@test.com"
            autoComplete="off"
          />
        </Field>
        <Button type="submit" disabled={addShare.isPending || email.trim() === ''}>
          {addShare.isPending ? 'Adding…' : 'Add'}
        </Button>
      </form>

      {shares.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No one added yet. Added people sign in to view — no email is sent.
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {shares.map((share) => (
            <li key={share.email} className="flex items-center justify-between py-2 text-sm">
              <span className="truncate font-mono text-xs">{share.email}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${share.email}`}
                disabled={removeShare.isPending}
                onClick={() => removeShare.mutate({ id: projectId, email: share.email })}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
