'use client';

import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { closeUpgradeDialog, useUpgradeDialog } from '@/stores/upgrade-dialog';

/**
 * Global dialog shown whenever a request fails a billing gate (opened from the
 * query client's mutation error handler) or when an "Upgrade" CTA opens it
 * directly. Mounted once in GlobalProviders. Shows the gate message and a link
 * to the billing page; the page itself runs checkout.
 */
export function UpgradeGateDialog() {
  const { open, message, cause } = useUpgradeDialog();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeUpgradeDialog()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-full bg-accent/10 text-accent">
            <Sparkles className="size-5" />
          </div>
          <DialogTitle>Upgrade your plan</DialogTitle>
          <DialogDescription>
            {message ?? 'This feature is available on a paid plan.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" type="button" onClick={closeUpgradeDialog}>
            Maybe later
          </Button>
          <Button
            render={<Link href={routes.billing} />}
            onClick={() => {
              track('upgrade_clicked', { placement: 'dialog', feature: cause?.feature });
              closeUpgradeDialog();
            }}
          >
            View plans
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
