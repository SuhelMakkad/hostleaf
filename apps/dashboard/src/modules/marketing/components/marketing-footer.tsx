import { Terminal } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/constants/routes';
import { BRAND_NAME, footerTagline, navLinks } from '@/modules/marketing/content';
import { ThemeSwitcher } from './theme-switcher';

export const MarketingFooter = () => {
  return (
    <footer className="mt-24 border-t pt-10 pb-12">
      <div className="sized-container grid gap-8 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="bg-primary/10 text-primary inline-flex size-6 items-center justify-center rounded-md">
              <Terminal className="size-3.5" />
            </span>
            {BRAND_NAME}
          </div>
          <p className="text-muted-foreground max-w-xs text-xs">{footerTagline}</p>
        </div>

        <div className="flex flex-col gap-2 text-xs">
          <span className="text-muted-foreground text-[0.65rem] font-medium tracking-wider uppercase">
            Product
          </span>
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-primary w-fit">
              {l.label}
            </Link>
          ))}
          <Link href={routes.signup} className="hover:text-primary w-fit">
            Sign up
          </Link>
        </div>

        <div className="flex flex-col gap-2 text-xs">
          <span className="text-muted-foreground text-[0.65rem] font-medium tracking-wider uppercase">
            Theme
          </span>
          <ThemeSwitcher />
        </div>
      </div>

      <div className="sized-container text-muted-foreground mt-10 text-[0.65rem]">
        © {new Date().getFullYear()} {BRAND_NAME}.
      </div>
    </footer>
  );
};
