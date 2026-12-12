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
} from '@workspace/ui/components/alert-dialog';
import { toast } from 'sonner';
import { useTRPC } from '@/components/providers/trpc';
import { track } from '@/lib/analytics';

export function DeleteFileDialog({
  projectId,
  path,
  onOpenChange,
}: {
  projectId: string;
  /** Path of the file pending deletion, or null when the dialog is closed. */
  path: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const remove = useMutation(
    trpc.project.deleteFile.mutationOptions({
      onSuccess: async (_data, vars) => {
        track('file_deleted');
        await queryClient.invalidateQueries(trpc.project.files.queryFilter({ id: projectId }));
        toast.success(`Deleted ${vars.path}.`);
        onOpenChange(false);
      },
    })
  );

  return (
    <AlertDialog
      open={path !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this file?</AlertDialogTitle>
          <AlertDialogDescription>
            <code className="text-xs">{path}</code> will be permanently removed from this site. This
            can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={remove.isPending}
            onClick={(e) => {
              e.preventDefault();
              if (path) remove.mutate({ id: projectId, path });
            }}
          >
            {remove.isPending ? 'Deleting…' : 'Delete file'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
