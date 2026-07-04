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
import { useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { DEFAULT_LABEL_COLOR, LABEL_COLOR_CLASSES, LABEL_COLORS } from '@/constants/label';
import { trackLabelCreated } from '@/lib/analytics';
import { cn } from '@/utils/cn';
import { LABEL_NAME_MAX_LENGTH } from '@/utils/label';

export function NewLabelDialog() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(DEFAULT_LABEL_COLOR);

  const create = useMutation(
    trpc.label.create.mutationOptions({
      onSuccess: async (label) => {
        await queryClient.invalidateQueries(trpc.label.list.queryFilter());
        toast.success(`Created “${label?.name}”.`);
        trackLabelCreated();
        setOpen(false);
        setName('');
        setColor(DEFAULT_LABEL_COLOR);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    create.mutate({ name: name.trim(), color });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <Plus />
            New label
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New label</DialogTitle>
            <DialogDescription>
              Create a label, then assign it to projects to group and filter them.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="label-name">Name</FieldLabel>
              <Input
                id="label-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Staging"
                maxLength={LABEL_NAME_MAX_LENGTH}
                autoFocus
                required
              />
            </Field>
            <Field>
              <FieldLabel>Color</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {LABEL_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={c === color}
                    onClick={() => setColor(c)}
                    className={cn(
                      'size-6 rounded-full transition-transform hover:scale-110',
                      'ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      LABEL_COLOR_CLASSES[c].swatch,
                      c === color && 'ring-2 ring-ring'
                    )}
                  />
                ))}
              </div>
            </Field>
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            <Button type="submit" disabled={create.isPending || !name.trim()}>
              {create.isPending ? 'Creating…' : 'Create label'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
