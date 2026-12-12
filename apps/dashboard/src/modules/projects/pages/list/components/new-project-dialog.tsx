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
  DialogTrigger,
} from '@workspace/ui/components/dialog';
import { Field, FieldLabel } from '@workspace/ui/components/field';
import { Input } from '@workspace/ui/components/input';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePlan } from '@/hooks/use-plan';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';
import { track } from '@/lib/analytics';
import { EmojiPickerButton } from '@/modules/projects/components/emoji-picker-button';
import { SubdomainField } from '@/modules/projects/components/subdomain-field';
import { SubdomainUpgradeNotice } from '@/modules/projects/components/subdomain-upgrade-notice';
import { useSubdomainStatus } from '@/modules/projects/hooks/use-subdomain-status';
import { slugifySubdomain, SUBDOMAIN_MIN_LENGTH } from '@/utils/subdomain';

export function NewProjectDialog({ className }: { className?: string }) {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  // Free plans can't choose a subdomain — they get the auto-generated URL and
  // see an upgrade nudge instead of the field (the server enforces this too).
  const { limits } = usePlan();
  const canChooseSubdomain = limits.canChooseSubdomain;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState<string | null>(null);
  // The subdomain seeds itself from the name until the user takes it over —
  // either by clicking the pencil (`manual`) or because the derived value hit an
  // error and we handed control back. `manualSubdomain` holds their edits.
  const [manual, setManual] = useState(false);
  const [manualSubdomain, setManualSubdomain] = useState('');

  // A name shorter than the minimum (or all punctuation) slugs to something
  // unusable; treat that as blank so the server just hands out a random URL.
  const slug = slugifySubdomain(name);
  const autoSubdomain = slug.length >= SUBDOMAIN_MIN_LENGTH ? slug : '';
  const subdomain = manual ? manualSubdomain : autoSubdomain;
  const subdomainStatus = useSubdomainStatus(subdomain);

  // If the auto-derived subdomain settles as already taken, drop into manual
  // mode (seeded with the slug) so the user can adjust it rather than being
  // stuck. We only react to `taken` — it is debounced, so it surfaces after the
  // name stops changing. `invalid` is synchronous and would fire mid-typing
  // whenever the slug momentarily equals a reserved word (e.g. `app` while
  // typing "App Redesign"); that case keeps the pencil for a manual override.
  useEffect(() => {
    if (!manual && subdomainStatus.state === 'taken') {
      setManualSubdomain(autoSubdomain);
      setManual(true);
    }
  }, [manual, subdomainStatus.state, autoSubdomain]);

  const reset = () => {
    setName('');
    setEmoji(null);
    setManual(false);
    setManualSubdomain('');
  };

  const create = useMutation(
    trpc.project.create.mutationOptions({
      onSuccess: async (project, variables) => {
        if (!project) {
          track('project_create_failed');
          toast.error('Could not create the project.');
          return;
        }
        track('project_created', { subdomain_type: variables.subdomain ? 'custom' : 'generated' });
        await queryClient.invalidateQueries(trpc.project.list.queryFilter());
        toast.success(`Created “${project.name}”.`);
        setOpen(false);
        reset();
        router.push(routes.project(project.id));
      },
      onError: (error) => {
        track('project_create_failed');
        toast.error(error.message);
      },
    })
  );

  // Empty subdomain is allowed (server generates a random URL); a non-empty one
  // must be valid and free before we let the form submit. Free plans never send
  // a subdomain, so the field can't block them.
  const subdomainBlocks =
    canChooseSubdomain &&
    subdomain.trim() !== '' &&
    (subdomainStatus.state === 'invalid' ||
      subdomainStatus.state === 'taken' ||
      subdomainStatus.state === 'checking');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || subdomainBlocks) return;
    track('project_create_started');
    create.mutate({
      name: name.trim(),
      subdomain: canChooseSubdomain ? subdomain.trim() || undefined : undefined,
      emoji: emoji ?? undefined,
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) track('project_create_opened');
        else reset();
      }}
    >
      <DialogTrigger
        render={
          <Button className={className}>
            <Plus />
            New project
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New project</DialogTitle>
            <DialogDescription>
              Create a project, then upload static files to get a shareable URL.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="project-name">Name</FieldLabel>
              <div className="flex items-center gap-2">
                <EmojiPickerButton
                  value={emoji}
                  onChange={setEmoji}
                  className="border border-border"
                  aria-label="Choose a project emoji"
                />
                <Input
                  id="project-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Checkout redesign"
                  maxLength={120}
                  autoFocus
                  required
                />
              </div>
            </Field>
            {canChooseSubdomain ? (
              <SubdomainField
                id="project-subdomain"
                value={subdomain}
                onChange={setManualSubdomain}
                status={subdomainStatus}
                allowEmpty
                allowGenerate
                editable={manual}
                onRequestEdit={() => {
                  setManualSubdomain(autoSubdomain);
                  setManual(true);
                }}
              />
            ) : (
              <SubdomainUpgradeNotice onNavigate={() => setOpen(false)} context="create" />
            )}
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            <Button type="submit" disabled={create.isPending || subdomainBlocks}>
              {create.isPending ? 'Creating…' : 'Create project'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
