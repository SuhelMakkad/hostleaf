'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@workspace/ui/components/alert-dialog';
import { Button } from '@workspace/ui/components/button';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { track } from '@/lib/analytics';

export function DeleteLabelDialog({ label }: { label: { id: string; name: string } }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const remove = useMutation(
    trpc.label.delete.mutationOptions({
      onSuccess: async () => {
        track('label_deleted');
        // The label list (with counts) and every project's label set may change.
        await Promise.all([
          queryClient.invalidateQueries(trpc.label.list.queryFilter()),
          queryClient.invalidateQueries(trpc.project.list.queryFilter()),
          queryClient.invalidateQueries(trpc.project.byId.queryFilter()),
        ]);
        toast.success(`Deleted “${label.name}”.`);
        setOpen(false);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${label.name}`}>
            <Trash2 />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{label.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the label and unassigns it from every project. Projects themselves are not
            affected. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            onClick={(e) => {
              e.preventDefault();
              remove.mutate({ id: label.id });
            }}
          >
            {remove.isPending ? 'Deleting…' : 'Delete label'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
