'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge } from '@workspace/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Progress } from '@workspace/ui/components/progress';
import { Eye, FolderGit2, HardDrive, Link2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { usePlan } from '@/hooks/use-plan';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { formatBytes, formatCount, PLAN_LABELS, type PlanLimits } from '@/lib/plan-limits';

/** Percentage filled for a metered resource. Unlimited (null) reads as 0 — the
 * bar is hidden in that case, so the value is only used for finite limits. */
const pct = (used: number, limit: number | null): number =>
  limit === null || limit === 0 ? 0 : Math.min(100, Math.round((used / limit) * 100));

/** Human summary of the entitlement (not metered — just allowed/limit copy). */
const visibilityCopy = (l: PlanLimits): string =>
  l.allowSharedVisibility
    ? 'Public, private & shared'
    : l.allowPrivateVisibility
      ? 'Public & private'
      : 'Public only';

const subdomainCopy = (l: PlanLimits): string =>
  l.canRenameSubdomain
    ? 'Custom, rename anytime'
    : l.canChooseSubdomain
      ? 'Custom at create'
      : 'Auto-generated';

export function UsagePage() {
  const trpc = useTRPC();
  const { plan, limits, isPending: planPending } = usePlan();
  const { data: usage, isPending: usagePending } = useQuery(trpc.billing.getUsage.queryOptions());

  if (planPending || usagePending || !usage) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const projectPct = pct(usage.projectCount, limits.projects);
  const storagePct = pct(usage.storageBytes, limits.totalStorageBytes);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Usage</h1>
          <p className="text-sm text-muted-foreground">
            Your consumption on the <span className="font-medium">{PLAN_LABELS[plan]}</span> plan.
          </p>
        </div>
        {plan !== 'pro' && (
          <Link
            href={routes.billing}
            onClick={() => track('upgrade_clicked', { placement: 'usage' })}
            className="text-sm font-medium text-primary underline-offset-2 hover:underline"
          >
            View plans
          </Link>
        )}
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MeterCard
          icon={FolderGit2}
          title="Projects"
          used={formatCount(usage.projectCount, '')}
          limit={formatCount(limits.projects)}
          unlimited={limits.projects === null}
          percent={projectPct}
        />
        <MeterCard
          icon={HardDrive}
          title="Storage"
          used={formatBytes(usage.storageBytes)}
          limit={formatBytes(limits.totalStorageBytes)}
          unlimited={false}
          percent={storagePct}
        />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-base">Plan limits</CardTitle>
          <CardDescription>What the {PLAN_LABELS[plan]} plan includes.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <LimitRow
              icon={HardDrive}
              term="Max file size"
              value={formatBytes(limits.maxFileSizeBytes)}
            />
            <LimitRow icon={Eye} term="Visibility" value={visibilityCopy(limits)} />
            <LimitRow icon={Link2} term="Subdomain" value={subdomainCopy(limits)} />
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

function MeterCard({
  icon: Icon,
  title,
  used,
  limit,
  unlimited,
  percent,
}: {
  icon: typeof FolderGit2;
  title: string;
  used: string;
  limit: string;
  unlimited: boolean;
  percent: number;
}) {
  const nearCap = percent >= 90;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Icon className="size-4" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-2xl font-semibold tabular-nums">{used}</span>
          {unlimited ? (
            <Badge variant="secondary">Unlimited</Badge>
          ) : (
            <span className="text-sm text-muted-foreground tabular-nums">of {limit}</span>
          )}
        </div>
        {!unlimited && (
          <Progress
            value={percent}
            aria-label={`${title} used`}
            className={nearCap ? '[&_[data-slot=progress-indicator]]:bg-destructive' : undefined}
          />
        )}
      </CardContent>
    </Card>
  );
}

function LimitRow({
  icon: Icon,
  term,
  value,
}: {
  icon: typeof FolderGit2;
  term: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col gap-0.5">
        <dt className="text-xs text-muted-foreground">{term}</dt>
        <dd className="text-sm">{value}</dd>
      </div>
    </div>
  );
}
