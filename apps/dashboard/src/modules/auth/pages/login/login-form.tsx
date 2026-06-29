'use client';

import { Button } from '@workspace/ui/components/button';
import { Field, FieldError, FieldLabel } from '@workspace/ui/components/field';
import { Input, PasswordInput } from '@workspace/ui/components/input';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { routes } from '@/constants/routes';
import { authClient } from '@/lib/auth-client';

// Only honor same-site, path-relative `next` targets so login can't be turned
// into an open redirect. Rejects absolute URLs and protocol-relative `//host`.
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return routes.home;
  }
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    const { error } = await authClient.signIn.email({ email, password });
    if (error) {
      setError(error.message ?? 'Could not sign in. Check your email and password.');
      setPending(false);
      return;
    }
    // Return to the originally requested page (e.g. the /access handshake) when
    // present; otherwise land on home. Read from the URL directly to avoid a
    // Suspense boundary around useSearchParams.
    const next = safeNext(new URLSearchParams(window.location.search).get('next'));
    // Full reload so server components pick up the new session cookie.
    router.replace(next);
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@test.com"
          autoComplete="email"
          autoFocus
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <PasswordInput
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </Field>
      {error && <FieldError>{error}</FieldError>}
      <Button type="submit" disabled={pending} className="mt-1">
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
