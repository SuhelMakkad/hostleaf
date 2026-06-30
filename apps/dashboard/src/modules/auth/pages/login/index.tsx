import { BRAND_NAME } from '@/constants/brand';
import { SocialButtons } from '@/modules/auth/components/social-buttons';

const ERROR_MESSAGES: Record<string, string> = {
  suspended: 'Your account has been suspended. Contact an administrator for help.',
  auth_failed: "We couldn't sign you in. Please try again.",
};

export function LoginPage({ error }: { error?: string }) {
  const message = error ? ERROR_MESSAGES[error] : undefined;

  return (
    <section className="w-full max-w-sm">
      <header className="flex flex-col text-center">
        <h1 className="text-lg font-semibold">Welcome to {BRAND_NAME}</h1>
        <p className="text-sm text-muted-foreground">Sign in with Google or GitHub to continue.</p>
      </header>
      <div className="mt-6">
        {message && (
          <p
            role="alert"
            className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-center text-sm text-destructive"
          >
            {message}
          </p>
        )}
        <SocialButtons />
        <p className="mt-4 text-center text-xs text-muted-foreground">
          New here? Signing in creates your account automatically.
        </p>
      </div>
    </section>
  );
}
