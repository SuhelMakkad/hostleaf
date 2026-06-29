import Link from 'next/link';
import { routes } from '@/constants/routes';
import { LoginForm } from './login-form';

export function LoginPage() {
  return (
    <section className="w-full max-w-sm">
      <header className="flex flex-col text-center">
        <h1 className="text-lg font-semibold">Welcome back</h1>
        <p className="text-sm text-muted-foreground">Sign in to the Previews dashboard.</p>
      </header>
      <div className="mt-6">
        <LoginForm />
        <p className="mt-4 text-xs text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href={routes.signup} className="text-primary underline-offset-4 hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </section>
  );
}
