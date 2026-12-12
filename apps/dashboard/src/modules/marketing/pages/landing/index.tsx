import { Button } from '@workspace/ui/components/button';
import { ArrowRight, Check, Terminal } from 'lucide-react';
import { MarketingFooter } from '@/modules/marketing/components/marketing-footer';
import { MarketingLink } from '@/modules/marketing/components/marketing-link';
import { PricingSection } from '@/modules/marketing/components/pricing-section';
import { closing, hero, mcpSetup, SITE_HOST } from '@/modules/marketing/pages/landing/content';
import { AgentSetup } from './_components/agent-setup';
import { ChatMock } from './_components/chat-mock';
import { ConsoleHeader } from './_components/console-header';
import { DeployMock } from './_components/deploy-mock';
import { FeatureGrid } from './_components/feature-grid';

// "Console": the product/developer-forward landing page. Server component.
export const LandingPage = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <ConsoleHeader />

      {/* Hero — centered on the detailed deploy mock */}
      <section className="relative overflow-hidden border-b">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)] bg-size-[40px_40px] opacity-40"
        />
        <div className="sized-container relative flex flex-col items-center py-16 text-center sm:py-20">
          <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {hero.title}
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground">
            {hero.subtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              className="h-11 px-6 text-sm"
              render={<MarketingLink placement="hero" href={hero.primaryCta.href} />}
            >
              {hero.primaryCta.label}
              <ArrowRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              className="h-11 px-6 font-mono text-sm"
              render={<MarketingLink placement="hero" href={hero.secondaryCta.href} />}
            >
              {hero.secondaryCta.label}
            </Button>
          </div>

          <div className="mt-12 w-full sm:mt-14">
            <DeployMock />
          </div>
        </div>
      </section>

      {/* Features — product-UI styled grid */}
      <section id="features" className="sized-container py-20">
        <div className="flex flex-col gap-3">
          <span className="flex items-center gap-2 font-mono text-xs tracking-widest text-primary uppercase">
            <Terminal className="size-3.5" /> features
          </span>
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-balance">
            Everything you need to ship a static site.
          </h2>
        </div>
        <div className="mt-10">
          <FeatureGrid />
        </div>
      </section>

      {/* How it works — terminal command output */}
      <section className="border-y bg-muted/30 py-20">
        <div className="sized-container">
          <div className="mb-10 flex flex-col items-center gap-3 text-center">
            <span className="font-mono text-xs tracking-widest text-primary uppercase">
              how it works
            </span>
            <h2 className="text-3xl font-semibold tracking-tight text-balance">
              Just ask your agent to host it.
            </h2>
          </div>
          <ChatMock />
        </div>
      </section>

      {/* Connect — copy-paste MCP setup per agent */}
      <section id="mcp" className="sized-container py-20">
        <div className="mb-10 flex flex-col items-center gap-3 text-center">
          <span className="font-mono text-xs tracking-widest text-primary uppercase">
            {mcpSetup.eyebrow}
          </span>
          <h2 className="text-3xl font-semibold tracking-tight text-balance">{mcpSetup.title}</h2>
          <p className="max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground">
            {mcpSetup.subtitle}
          </p>
        </div>
        <AgentSetup />
      </section>

      <PricingSection />

      {/* Closing CTA — terminal prompt panel */}
      <section className="sized-container py-20">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,var(--border)_1px,transparent_0)] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)] bg-size-[20px_20px] opacity-50"
          />
          <div className="relative flex flex-col items-center px-6 py-16 text-center">
            <p className="font-mono text-[0.7rem] text-muted-foreground">
              <span className="text-primary">$</span> hostleaf init
            </p>
            <h2 className="mt-4 max-w-xl text-3xl font-semibold tracking-tight text-balance">
              {closing.title}
            </h2>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">{closing.subtitle}</p>
            <Button
              className="mt-8 h-11 px-6 text-sm"
              render={<MarketingLink placement="closing" href={closing.cta.href} />}
            >
              {closing.cta.label}
              <ArrowRight className="size-4" />
            </Button>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 font-mono text-[0.7rem] text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> free tier, no card
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> live at {SITE_HOST}
              </li>
            </ul>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
};
