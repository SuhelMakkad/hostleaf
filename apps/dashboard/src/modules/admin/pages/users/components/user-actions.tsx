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
import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { MoreHorizontal, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import type { AdminUser } from '@/server/features/admin';

/** Row actions for a single user: promote/demote and suspend/unsuspend. */
export function UserActions({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [roleOpen, setRoleOpen] = useState(false);
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [unsuspendOpen, setUnsuspendOpen] = useState(false);

  const isAdmin = user.role === 'admin';

  const invalidate = () => queryClient.invalidateQueries(trpc.admin.listUsers.queryFilter());

  const setRole = useMutation(
    trpc.admin.setRole.mutationOptions({
      onSuccess: async () => {
        await invalidate();
        toast.success(
          isAdmin ? `Removed admin from ${user.name}.` : `${user.name} is now an admin.`
        );
        setRoleOpen(false);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const setSuspended = useMutation(
    trpc.admin.setSuspended.mutationOptions({
      onSuccess: async () => {
        await invalidate();
        toast.success(user.suspended ? `Unsuspended ${user.name}.` : `Suspended ${user.name}.`);
        setSuspendOpen(false);
        setUnsuspendOpen(false);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  // Acting on your own account would let you lock yourself out (and is blocked
  // server-side), so we hide the menu entirely for your own row. Placed after
  // the hooks so hook order stays stable across renders.
  if (isSelf) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${user.name}`}>
              <MoreHorizontal />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem onClick={() => setRoleOpen(true)}>
            {isAdmin ? <ShieldOff /> : <ShieldCheck />}
            {isAdmin ? 'Remove admin' : 'Make admin'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {user.suspended ? (
            <DropdownMenuItem onClick={() => setUnsuspendOpen(true)}>
              <UserCheck />
              Unsuspend user
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onClick={() => setSuspendOpen(true)}>
              <UserX />
              Suspend user
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Promote / demote confirmation */}
      <AlertDialog open={roleOpen} onOpenChange={setRoleOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isAdmin ? `Remove admin from ${user.name}?` : `Make ${user.name} an admin?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isAdmin
                ? 'They will lose access to the admin dashboard and user management.'
                : 'They will be able to view usage, manage users, and access every project.'}
              {' Takes effect within a few minutes (on their next session refresh).'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={setRole.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={setRole.isPending}
              onClick={(e) => {
                e.preventDefault();
                setRole.mutate({ userId: user.id, role: isAdmin ? 'member' : 'admin' });
              }}
            >
              {setRole.isPending ? 'Saving…' : isAdmin ? 'Remove admin' : 'Make admin'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Suspend confirmation */}
      <AlertDialog open={suspendOpen} onOpenChange={setSuspendOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Suspend {user.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be blocked from signing in, and existing sessions stop working within a few
              minutes (on the next session refresh).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={setSuspended.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={setSuspended.isPending}
              onClick={(e) => {
                e.preventDefault();
                setSuspended.mutate({ userId: user.id, suspended: true });
              }}
            >
              {setSuspended.isPending ? 'Suspending…' : 'Suspend user'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Unsuspend confirmation */}
      <AlertDialog open={unsuspendOpen} onOpenChange={setUnsuspendOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unsuspend {user.name}?</AlertDialogTitle>
            <AlertDialogDescription>They will be able to sign in again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={setSuspended.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={setSuspended.isPending}
              onClick={(e) => {
                e.preventDefault();
                setSuspended.mutate({ userId: user.id, suspended: false });
              }}
            >
              {setSuspended.isPending ? 'Unsuspending…' : 'Unsuspend user'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
