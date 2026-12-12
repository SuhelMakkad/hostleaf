import { Terminal } from 'lucide-react';
import { routes } from '@/constants/routes';
import { MarketingLink } from '@/modules/marketing/components/marketing-link';
import { BRAND_NAME, footerTagline, navLinks } from '@/modules/marketing/pages/landing/content';
import { ThemeSwitcher } from './theme-switcher';

export const MarketingFooter = () => {
  return (
    <footer className="mt-24 border-t pt-10 pb-12">
      <div className="sized-container grid gap-8 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Terminal className="size-3.5" />
            </span>
            {BRAND_NAME}
          </div>
          <p className="max-w-xs text-xs text-muted-foreground">{footerTagline}</p>
        </div>

        <div className="flex flex-col gap-2 text-xs">
          <span className="text-[0.65rem] font-medium tracking-wider text-muted-foreground uppercase">
            Product
          </span>
          {navLinks.map((l) => (
            <MarketingLink
              placement="footer"
              key={l.href}
              href={l.href}
              className="w-fit hover:text-primary"
            >
              {l.label}
            </MarketingLink>
          ))}
          <MarketingLink
            placement="footer"
            href={routes.signup}
            className="w-fit hover:text-primary"
          >
            Sign up
          </MarketingLink>
        </div>

        <div className="flex flex-col gap-2 text-xs">
          <span className="text-[0.65rem] font-medium tracking-wider text-muted-foreground uppercase">
            Theme
          </span>
          <ThemeSwitcher />
        </div>
      </div>

      <div className="sized-container mt-10 text-[0.65rem] text-muted-foreground">
        © {new Date().getFullYear()} {BRAND_NAME}.
      </div>
    </footer>
  );
};
