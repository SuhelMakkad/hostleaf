import { Bot, Globe, Terminal, Zap } from 'lucide-react';
import { ModeToggle } from '@/components/theme-toggle';
import { BRAND_NAME } from '@/constants/brand';
import { cn } from '@/utils/cn';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ noindex: true });

/** Product highlights shown on the brand panel of the auth split-screen. */
const HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Instant deploys',
    desc: 'Drop a folder or zip and your site is live in seconds.',
  },
  {
    icon: Globe,
    title: 'Custom subdomains',
    desc: 'Pick a memorable URL and rename it anytime.',
  },
  {
    icon: Bot,
    title: 'Built for AI agents',
    desc: 'Create and manage projects from Claude or any MCP client.',
  },
] as const;

const LogoAndName = ({ className }: { className?: string }) => (
  <div className={cn('relative flex items-center gap-2.5', className)}>
    <div className="grid size-10 place-content-center rounded-md bg-accent shadow">
      <Terminal className="size-5" />
    </div>
    <div className="flex flex-col leading-none">
      <span className="text-sm font-semibold">{BRAND_NAME}</span>
      <span className="text-xs text-primary-foreground/70">Share Demos & POCs </span>
    </div>
  </div>
);

/** Split-screen shell for the unauthenticated auth pages (login / signup). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel — hidden on small screens. */}
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        {/* Decorative layers. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] bg-size-[22px_22px] opacity-[0.07]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-primary-foreground/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -bottom-32 size-112 rounded-full bg-black/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/25 via-transparent to-white/5"
        />

        {/* Logo. */}
        <LogoAndName />

        {/* Pitch. */}
        <div className="relative max-w-md">
          <h1 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance">
            From HTML file to live URL, share demos and POCs in seconds.
          </h1>
          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="flex items-start gap-3.5">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-foreground/15 ring-1 ring-primary-foreground/20">
                  <Icon className="size-4" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs font-medium text-primary-foreground/70">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-foreground/60"></p>
      </aside>

      {/* Form column. */}
      <main className="relative flex flex-col items-center justify-center gap-8 px-4 py-12">
        <ModeToggle className="absolute top-4 right-4" />

        <LogoAndName className="absolute top-4 left-4 lg:hidden" />

        {children}
      </main>
    </div>
  );
}
