'use client';

import { Button } from '@workspace/ui/components/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@workspace/ui/components/field';
import { Input, PasswordInput } from '@workspace/ui/components/input';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { routes } from '@/constants/routes';
import { authClient } from '@/lib/auth-client';

// Mirror the server-side policy (auth config) so users get fast feedback.
const MIN_PASSWORD_LENGTH = 12;

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    const { error } = await authClient.signUp.email({ name, email, password });
    if (error) {
      setError(error.message ?? 'Could not create your account.');
      setPending(false);
      return;
    }
    // Full reload so server components pick up the new session cookie.
    router.replace(routes.home);
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="name">Name</FieldLabel>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Suhel Makkad"
          autoComplete="name"
          autoFocus
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="suhel@test.com"
          autoComplete="email"
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <PasswordInput
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
        <FieldDescription>At least {MIN_PASSWORD_LENGTH} characters.</FieldDescription>
      </Field>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={pending} className="mt-1">
        {pending ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
