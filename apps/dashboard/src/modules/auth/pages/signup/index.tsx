import { SocialButtons } from '@/modules/auth/components/social-buttons';

export function SignupPage() {
  return (
    <section className="w-full max-w-sm">
      <header className="flex flex-col text-center">
        <h1 className="text-lg font-semibold">Create your account</h1>
        <p className="text-sm text-muted-foreground">
          Continue with Google or GitHub — no password needed.
        </p>
      </header>
      <div className="mt-6">
        <SocialButtons />
      </div>
    </section>
  );
}
