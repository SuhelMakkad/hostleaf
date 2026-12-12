'use client';

import { Button } from '@workspace/ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@workspace/ui/components/field';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { env } from '@/utils/env';

const HOST = env.NEXT_PUBLIC_SITE_HOST;

/**
 * Shown in place of the subdomain field on the Free plan, where choosing or
 * renaming a subdomain is gated. Explains the auto-generated URL behavior and
 * links to the billing page to upgrade.
 */
export function SubdomainUpgradeNotice({
  onNavigate,
  context,
}: {
  onNavigate?: () => void;
  context: 'create' | 'rename';
}) {
  return (
    <Field>
      <FieldLabel>Subdomain</FieldLabel>
      <div className="flex flex-col gap-3 rounded-md border border-dashed border-border bg-muted/30 p-3">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-accent" />
          <p className="text-sm text-muted-foreground">
            {context === 'create' ? (
              <>
                You’ll get an automatic <span className="font-mono">random.{HOST}</span> URL.
                Upgrade to choose your own subdomain.
              </>
            ) : (
              <>Renaming your subdomain is a Pro feature. Upgrade to change your URL.</>
            )}
          </p>
        </div>
        <Button
          size="sm"
          className="self-start"
          render={<Link href={routes.billing} />}
          onClick={() => {
            track('upgrade_clicked', { placement: context });
            onNavigate?.();
          }}
        >
          <Sparkles />
          Upgrade
        </Button>
      </div>
      <FieldDescription>
        {context === 'create'
          ? 'Custom subdomains are available on Standard and Pro.'
          : 'Renaming subdomains is available on Pro.'}
      </FieldDescription>
    </Field>
  );
}
