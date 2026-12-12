'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { usePlan } from '@/hooks/use-plan';
import { useTRPC } from '@/components/providers/trpc';
import { track } from '@/lib/analytics';
import { SubdomainField } from '@/modules/projects/components/subdomain-field';
import { SubdomainUpgradeNotice } from '@/modules/projects/components/subdomain-upgrade-notice';
import { useSubdomainStatus } from '@/modules/projects/hooks/use-subdomain-status';
import { normalizeSubdomain } from '@/utils/subdomain';

export function ChangeSubdomainDialog({
  project,
  open,
  onOpenChange,
}: {
  project: { id: string; subdomain: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { limits } = usePlan();
  const canRenameSubdomain = limits.canRenameSubdomain;
  const [value, setValue] = useState(project.subdomain);
  const status = useSubdomainStatus(value, { currentSubdomain: project.subdomain });

  // Reset the field to the current subdomain whenever the dialog (re)opens.
  useEffect(() => {
    if (open) setValue(project.subdomain);
  }, [open, project.subdomain]);

  const update = useMutation(
    trpc.project.updateSubdomain.mutationOptions({
      onSuccess: async (row) => {
        if (row) track('subdomain_changed');
        await Promise.all([
          queryClient.invalidateQueries(trpc.project.byId.queryFilter({ id: project.id })),
          queryClient.invalidateQueries(trpc.project.list.queryFilter()),
        ]);
        toast.success(`Subdomain changed to “${row?.subdomain}”.`);
        onOpenChange(false);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const normalized = normalizeSubdomain(value);
  const unchanged = normalized === normalizeSubdomain(project.subdomain);
  const canSubmit =
    canRenameSubdomain &&
    !unchanged &&
    !update.isPending &&
    status.state === 'available' &&
    normalized !== '';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    update.mutate({ id: project.id, subdomain: normalized });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Change subdomain</DialogTitle>
            <DialogDescription>
              The new URL takes effect immediately. The old URL stops working — update any shared
              links. Hosted files are not affected.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6">
            {canRenameSubdomain ? (
              <SubdomainField value={value} onChange={setValue} status={status} />
            ) : (
              <SubdomainUpgradeNotice context="rename" onNavigate={() => onOpenChange(false)} />
            )}
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            {canRenameSubdomain && (
              <Button type="submit" disabled={!canSubmit}>
                {update.isPending ? 'Saving…' : 'Save subdomain'}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
