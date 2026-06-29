'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge } from '@workspace/ui/components/badge';
import { Skeleton } from '@workspace/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@workspace/ui/components/table';
import { PLAN_LABELS } from '@/lib/plan-limits';
import { useTRPC } from '@/components/providers/trpc';
import { UserActions } from './components/user-actions';

/** Stripe statuses that mean the subscription isn't cleanly active — surfaced as
 * a subtext under the plan badge so admins can spot billing problems. */
const PROBLEM_STATUSES = new Set(['past_due', 'unpaid', 'incomplete', 'incomplete_expired']);

/** Admin users page: list every user with role/suspension management actions. */
export function AdminUsersPage() {
  const trpc = useTRPC();
  const { data: users, isLoading } = useQuery(trpc.admin.listUsers.queryOptions());
  const { data: me } = useQuery(trpc.auth.me.queryOptions());

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>User</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Plan</TableHead>
          <TableHead className="text-right">Projects</TableHead>
          <TableHead>Joined</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-0" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <TableRow key={i}>
              <TableCell colSpan={7}>
                <Skeleton className="h-8 w-full" />
              </TableCell>
            </TableRow>
          ))
        ) : !users || users.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
              No users yet.
            </TableCell>
          </TableRow>
        ) : (
          users.map((user) => {
            const isSelf = user.id === me?.id;
            const isAdmin = user.role === 'admin';
            return (
              <TableRow key={user.id}>
                <TableCell>
                  <div className="flex items-center gap-2 font-medium">
                    {user.name}
                    {isSelf && (
                      <Badge variant="secondary" className="text-[10px]">
                        You
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">{user.email}</div>
                </TableCell>
                <TableCell>
                  {isAdmin ? <Badge>Admin</Badge> : <Badge variant="secondary">Member</Badge>}
                </TableCell>
                <TableCell>
                  {user.plan === 'free' ? (
                    <Badge variant="outline">{PLAN_LABELS[user.plan]}</Badge>
                  ) : (
                    <Badge>{PLAN_LABELS[user.plan]}</Badge>
                  )}
                  {user.subscriptionStatus &&
                    PROBLEM_STATUSES.has(user.subscriptionStatus) && (
                      <div className="mt-0.5 text-xs text-destructive">
                        {user.subscriptionStatus.replace(/_/g, ' ')}
                      </div>
                    )}
                  {user.plan !== 'free' &&
                    user.subscriptionStatus === 'trialing' && (
                      <div className="mt-0.5 text-xs text-muted-foreground">Trialing</div>
                    )}
                  {user.plan !== 'free' && user.currentPeriodEnd && (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      Renews {new Date(user.currentPeriodEnd).toLocaleDateString()}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{user.projectCount}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {new Date(user.createdAt).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  {user.suspended ? (
                    <Badge variant="destructive">Suspended</Badge>
                  ) : (
                    <span className="text-sm text-muted-foreground">Active</span>
                  )}
                </TableCell>
                <TableCell>
                  <UserActions user={user} isSelf={isSelf} />
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
}
