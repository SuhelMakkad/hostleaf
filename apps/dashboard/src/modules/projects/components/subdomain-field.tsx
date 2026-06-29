'use client';

import { Field, FieldDescription, FieldLabel } from '@workspace/ui/components/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@workspace/ui/components/input-group';
import { Check, Loader2, Pencil, Shuffle } from 'lucide-react';
import type { SubdomainStatus } from '@/modules/projects/hooks/use-subdomain-status';
import { cn } from '@/utils/cn';
import { env } from '@/utils/env';
import { generateProjectId } from '@/utils/project-id';
import { SUBDOMAIN_MAX_LENGTH } from '@/utils/subdomain';

const HOST = env.NEXT_PUBLIC_SITE_HOST;

/**
 * Subdomain text input with a live `.<host>` preview and inline status. Purely
 * presentational — the parent owns the value and the {@link SubdomainStatus}
 * (see {@link import('@/modules/projects/hooks/use-subdomain-status').useSubdomainStatus}) so it
 * can also gate form submission.
 */
export function SubdomainField({
  id = 'subdomain',
  value,
  onChange,
  status,
  label = 'Subdomain',
  // When true, an empty value is valid and yields a random URL (create form).
  allowEmpty = false,
  // When true, show an inline button that fills a random subdomain.
  allowGenerate = false,
  // When false, the value is auto-derived (e.g. from the project name): the
  // input is read-only and a pencil reveals it for free-form editing via
  // `onRequestEdit`. Defaults to true so the rename form stays editable.
  editable = true,
  onRequestEdit,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  status: SubdomainStatus;
  label?: string;
  allowEmpty?: boolean;
  allowGenerate?: boolean;
  editable?: boolean;
  onRequestEdit?: () => void;
}) {
  const invalid = status.state === 'invalid' || status.state === 'taken';

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-1.5">
        <InputGroup className="flex-1">
          <InputGroupInput
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={allowEmpty ? 'random (leave blank)' : 'my-checkout'}
            maxLength={SUBDOMAIN_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={invalid}
            readOnly={!editable}
            onClick={editable ? undefined : onRequestEdit}
            className={cn('font-mono lowercase', !editable && 'cursor-pointer')}
          />
          <InputGroupAddon align="inline-end">
            {status.state === 'checking' && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
            {status.state === 'available' && value !== '' && (
              <Check className="size-4 text-emerald-600 dark:text-emerald-500" />
            )}
            {!editable ? (
              <InputGroupButton
                type="button"
                size="icon-xs"
                onClick={onRequestEdit}
                aria-label="Edit the subdomain"
              >
                <Pencil />
                <span className="sr-only">Edit the subdomain</span>
              </InputGroupButton>
            ) : (
              allowGenerate && (
                <InputGroupButton
                  type="button"
                  size="icon-xs"
                  onClick={() => onChange(generateProjectId())}
                  aria-label="Generate a random subdomain"
                >
                  <Shuffle />
                  <span className="sr-only">Generate a random subdomain</span>
                </InputGroupButton>
              )
            )}
          </InputGroupAddon>
        </InputGroup>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">.{HOST}</span>
      </div>

      {invalid ? (
        <FieldDescription className="text-destructive">
          {status.state === 'invalid' || status.state === 'taken' ? status.message : null}
        </FieldDescription>
      ) : (
        <FieldDescription
          className={cn(
            status.state === 'available' && value !== '' && 'text-emerald-600 dark:text-emerald-500'
          )}
        >
          {status.state === 'available' && value !== ''
            ? 'Available'
            : !editable
              ? 'Set from the project name. Click the pencil to customize.'
              : allowEmpty
                ? 'Lowercase letters, numbers, and hyphens. Leave blank for a random URL.'
                : 'Lowercase letters, numbers, and hyphens.'}
        </FieldDescription>
      )}
    </Field>
  );
}
