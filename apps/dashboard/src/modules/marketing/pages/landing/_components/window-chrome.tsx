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
        'bg-card border-border overflow-hidden rounded-xl border shadow-xl shadow-black/5',
        className
      )}
    >
      <div className="border-border/80 bg-muted/40 flex items-center gap-3 border-b px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          {/* Neutral terminal-window dots — allowed literal colors. */}
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </div>

        {label ? (
          urlBar ? (
            <div className="bg-background/70 border-border/70 text-muted-foreground mx-auto flex max-w-[60%] items-center gap-1.5 truncate rounded-md border px-2.5 py-1 font-mono text-[0.7rem]">
              <span className="bg-primary size-1.5 shrink-0 rounded-full" />
              <span className="truncate">{label}</span>
            </div>
          ) : (
            <span className="text-muted-foreground mx-auto font-mono text-[0.7rem] tracking-tight">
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
