import Link from 'next/link';
import { routes } from '@/constants/routes';
import { SignupForm } from './signup-form';

export function SignupPage() {
  return (
    <section className="w-full max-w-sm">
      <header className="flex flex-col text-center">
        <h1 className="text-lg font-semibold">Create your account</h1>
        <p className="text-sm text-muted-foreground">Sign up with your email address.</p>
      </header>
      <div className="mt-6">
        <SignupForm />
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Already have an account?{' '}
          <Link
            href={routes.login}
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}
