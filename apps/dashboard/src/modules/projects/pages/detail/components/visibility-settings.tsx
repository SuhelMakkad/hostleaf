'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@workspace/ui/components/badge';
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
import { Globe, Lock, Sparkles, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import Link from 'next/link';
import { usePlan } from '@/hooks/use-plan';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { minimumPlanFor, PLAN_LABELS, type PlanLimits } from '@/lib/plan-limits';
import type { Visibility } from '@/server/db/schema';

const OPTIONS: {
  value: Visibility;
  label: string;
  icon: typeof Globe;
  hint: string;
  // Whether the plan permits this option. Public is always allowed; private and
  // shared are gated (see plan-limits.ts) — kept in sync with the server gate.
  allowed: (limits: PlanLimits) => boolean;
}[] = [
  {
    value: 'public',
    label: 'Public',
    icon: Globe,
    hint: 'Anyone who can reach the link can view.',
    allowed: () => true,
  },
  {
    value: 'private',
    label: 'Private',
    icon: Lock,
    hint: 'Any signed-in user can view.',
    allowed: (l) => l.allowPrivateVisibility,
  },
  {
    value: 'shared',
    label: 'Shared',
    icon: Users,
    hint: 'Only you and the people you add below can view.',
    allowed: (l) => l.allowSharedVisibility,
  },
];

export function VisibilitySettings({
  project,
}: {
  project: { id: string; visibility: Visibility };
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { limits } = usePlan();

  const setVisibility = useMutation(
    trpc.project.setVisibility.mutationOptions({
      onSuccess: (_data, variables) => {
        track('visibility_changed', { visibility: variables.visibility });
        return Promise.all([
          queryClient.invalidateQueries(trpc.project.byId.queryFilter({ id: project.id })),
          queryClient.invalidateQueries(trpc.project.list.queryFilter()),
        ]);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const active = OPTIONS.find((o) => o.value === project.visibility) ?? OPTIONS[0];
  // Options the current plan can't use — surfaced up front so the user sees the
  // requirement before trying (rather than hitting a gate error on select).
  const gated = OPTIONS.filter((o) => !o.allowed(limits));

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
            {OPTIONS.map(({ value, label, icon: Icon, allowed }) => {
              const isAllowed = allowed(limits);
              return (
                <SelectItem key={value} value={value} disabled={!isAllowed}>
                  <span className="flex w-full items-center gap-2">
                    <Icon className="size-3.5" />
                    {label}
                    {!isAllowed && (
                      <Badge variant="secondary" className="ml-auto text-[10px]">
                        {PLAN_LABELS[minimumPlanFor(allowed)]}
                      </Badge>
                    )}
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{active.hint}</p>
      </div>

      {gated.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-accent" />
          {gated
            .map((o) => `${o.label} needs ${PLAN_LABELS[minimumPlanFor(o.allowed)]}`)
            .join(' · ')}
          .
          <Link
            href={routes.billing}
            onClick={() => track('upgrade_clicked', { placement: 'visibility' })}
            className="font-medium underline-offset-2 hover:underline"
          >
            View plans
          </Link>
        </p>
      )}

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
        track('share_added');
        await invalidate();
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const removeShare = useMutation(
    trpc.project.removeShare.mutationOptions({
      onSuccess: () => {
        track('share_removed');
        return invalidate();
      },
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
          No one added yet. People you add get an email and sign in with that address to view.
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
