import { steps } from '@/modules/marketing/content';
import { WindowChrome } from './window-chrome';

// "deploy in 3 steps" rendered like terminal command output. Static.
export const TerminalSteps = () => {
  return (
    <WindowChrome label="hostleaf — deploy" className="mx-auto w-full max-w-2xl">
      <div className="space-y-4 bg-card p-5 font-mono text-[0.78rem] leading-relaxed sm:p-6">
        {steps.map(({ icon: Icon, title, description }, i) => (
          <div key={title} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-primary select-none">$</span>
              <span className="text-foreground">hostleaf {title.toLowerCase()}</span>
              <Icon className="ms-1 size-3.5 text-muted-foreground/60" />
              <span className="ms-auto text-muted-foreground/50 select-none">
                step {String(i + 1).padStart(2, '0')}
              </span>
            </div>
            <div className="flex items-start gap-2 ps-4 text-muted-foreground">
              <span className="text-primary/60 select-none">→</span>
              <span>{description}</span>
            </div>
          </div>
        ))}

        <div className="flex items-center gap-2 border-t border-border/60 pt-3 text-muted-foreground">
          <span className="text-primary select-none">$</span>
          <span className="inline-block h-3.5 w-2 animate-pulse bg-foreground/80" aria-hidden />
        </div>
      </div>
    </WindowChrome>
  );
};
