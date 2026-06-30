import { Button } from '@workspace/ui/components/button';
import { Terminal } from 'lucide-react';
import Link from 'next/link';
import { ModeToggle } from '@/components/theme-toggle';
import { routes } from '@/constants/routes';
import { BRAND_NAME, navLinks } from '@/modules/marketing/content';

// Console-styled header. Server component; ModeToggle is its own client island.
export const ConsoleHeader = () => {
  return (
    <header className="sticky top-0 z-20 w-full border-b border-border/60 bg-background/80 backdrop-blur-md">
      <nav className="sized-container flex h-14 items-center gap-2">
        <Link
          href={routes.landing}
          className="me-auto flex items-center gap-2 font-mono text-sm font-semibold tracking-tight"
        >
          <span className="inline-flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Terminal className="size-3.5" />
          </span>
          {BRAND_NAME.toLowerCase()}
          <span className="text-primary">_</span>
        </Link>

        {navLinks.map((l) => (
          <Button
            key={l.href}
            size="sm"
            variant="ghost"
            className="hidden font-mono text-xs sm:inline-flex"
            render={<Link href={l.href} />}
          >
            {l.label.toLowerCase()}
          </Button>
        ))}

        <Button
          size="sm"
          variant="ghost"
          className="font-mono text-xs"
          render={<Link href={routes.login} />}
        >
          sign in
        </Button>
        <Button size="sm" className="font-mono text-xs" render={<Link href={routes.signup} />}>
          start free
        </Button>
        <ModeToggle />
      </nav>
    </header>
  );
};
