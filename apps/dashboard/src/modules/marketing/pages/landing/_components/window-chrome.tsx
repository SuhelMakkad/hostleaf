import { cn } from '@/utils/cn';

type WindowChromeProps = {
  /** Text shown in the faux address / title bar. */
  label?: string;
  /** Optional right-aligned status node inside the title bar. */
  trailing?: React.ReactNode;
  /** Render the label inside a pill that looks like a URL bar. */
  urlBar?: boolean;
  className?: string;
  children: React.ReactNode;
};

// Reusable browser/terminal window chrome: neutral traffic-light dots + a
// title/address bar. Purely presentational.
export const WindowChrome = ({
  label,
  trailing,
  urlBar = false,
  className,
  children,
}: WindowChromeProps) => {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card shadow-xl shadow-black/5',
        className
      )}
    >
      <div className="flex items-center gap-3 border-b border-border/80 bg-muted/40 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          {/* Neutral terminal-window dots — allowed literal colors. */}
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </div>

        {label ? (
          urlBar ? (
            <div className="mx-auto flex max-w-[60%] items-center gap-1.5 truncate rounded-md border border-border/70 bg-background/70 px-2.5 py-1 font-mono text-[0.7rem] text-muted-foreground">
              <span className="size-1.5 shrink-0 rounded-full bg-primary" />
              <span className="truncate">{label}</span>
            </div>
          ) : (
            <span className="mx-auto font-mono text-[0.7rem] tracking-tight text-muted-foreground">
              {label}
            </span>
          )
        ) : null}

        {trailing ? <div className="ms-auto flex items-center">{trailing}</div> : null}
      </div>
      {children}
    </div>
  );
};
