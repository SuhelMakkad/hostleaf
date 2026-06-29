'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, KeyRound, MoreHorizontal, ShieldCheck, ShieldOff, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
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
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { Field, FieldDescription, FieldLabel } from '@workspace/ui/components/field';
import { Input } from '@workspace/ui/components/input';
import type { AdminUser } from '@/server/features/admin';

/** Row actions for a single user: promote/demote and ban/unban. */
export function UserActions({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [roleOpen, setRoleOpen] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [unbanOpen, setUnbanOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const MIN_PASSWORD_LENGTH = 12;
  const passwordTooShort = newPassword.length < MIN_PASSWORD_LENGTH;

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

  const banUser = useMutation(
    trpc.admin.banUser.mutationOptions({
      onSuccess: async () => {
        await invalidate();
        toast.success(`Banned ${user.name}.`);
        setBanOpen(false);
        setReason('');
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const unbanUser = useMutation(
    trpc.admin.unbanUser.mutationOptions({
      onSuccess: async () => {
        await invalidate();
        toast.success(`Unbanned ${user.name}.`);
        setUnbanOpen(false);
      },
      onError: (error) => toast.error(error.message),
    })
  );

  const setUserPassword = useMutation(
    trpc.admin.setUserPassword.mutationOptions({
      onSuccess: () => {
        toast.success(`Password reset for ${user.name}.`);
        setPasswordOpen(false);
        setNewPassword('');
      },
      onError: (error) => toast.error(error.message),
    })
  );

  // Acting on your own account would let you lock yourself out (or is blocked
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
          <DropdownMenuItem onClick={() => setPasswordOpen(true)}>
            <KeyRound />
            Reset password
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setRoleOpen(true)}>
            {isAdmin ? <ShieldOff /> : <ShieldCheck />}
            {isAdmin ? 'Remove admin' : 'Make admin'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {user.banned ? (
            <DropdownMenuItem onClick={() => setUnbanOpen(true)}>
              <UserCheck />
              Unban user
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onClick={() => setBanOpen(true)}>
              <Ban />
              Ban user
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
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={setRole.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={setRole.isPending}
              onClick={(e) => {
                e.preventDefault();
                setRole.mutate({ userId: user.id, role: isAdmin ? 'user' : 'admin' });
              }}
            >
              {setRole.isPending ? 'Saving…' : isAdmin ? 'Remove admin' : 'Make admin'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Ban with optional reason */}
      <Dialog open={banOpen} onOpenChange={setBanOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ban {user.name}?</DialogTitle>
            <DialogDescription>
              They will be signed out immediately and blocked from signing back in.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4">
            <Field>
              <FieldLabel htmlFor="ban-reason">Reason (optional)</FieldLabel>
              <Input
                id="ban-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Violation of usage policy"
                maxLength={500}
                autoFocus
              />
            </Field>
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            <Button
              variant="destructive"
              disabled={banUser.isPending}
              onClick={() =>
                banUser.mutate({ userId: user.id, reason: reason.trim() || undefined })
              }
            >
              {banUser.isPending ? 'Banning…' : 'Ban user'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset password */}
      <Dialog
        open={passwordOpen}
        onOpenChange={(open) => {
          setPasswordOpen(open);
          if (!open) setNewPassword('');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset password for {user.name}?</DialogTitle>
            <DialogDescription>
              Set a new password for this account. Share it with the user over a secure channel —
              they can change it after signing in.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4">
            <Field>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 12 characters"
                autoComplete="new-password"
                maxLength={128}
                autoFocus
              />
              <FieldDescription>
                Must be at least {MIN_PASSWORD_LENGTH} characters.
              </FieldDescription>
            </Field>
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            <Button
              disabled={setUserPassword.isPending || passwordTooShort}
              onClick={() => setUserPassword.mutate({ userId: user.id, newPassword })}
            >
              {setUserPassword.isPending ? 'Resetting…' : 'Reset password'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unban confirmation */}
      <AlertDialog open={unbanOpen} onOpenChange={setUnbanOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unban {user.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              They will be able to sign in again. Their previous sessions stay revoked.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={unbanUser.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={unbanUser.isPending}
              onClick={(e) => {
                e.preventDefault();
                unbanUser.mutate({ userId: user.id });
              }}
            >
              {unbanUser.isPending ? 'Unbanning…' : 'Unban user'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
