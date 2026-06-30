import { features } from '@/modules/marketing/pages/landing/content';
import { cn } from '@/utils/cn';

// Feature cards styled like real product UI: status dot + monospace label chip.
export const FeatureGrid = () => {
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2">
      {features.map(({ icon: Icon, title, description }, i) => (
        <div
          key={title}
          className={cn(
            'group relative flex flex-col gap-3 bg-card p-6 outline outline-border',
            // Spotlight the last card across both columns when the count is odd,
            // avoiding an empty cell in the two-column grid.
            features.length % 2 === 1 && i === features.length - 1 && 'sm:col-span-2'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="size-4.5" />
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[0.65rem] text-muted-foreground/70">
              <span className="size-1.5 rounded-full bg-primary" />
              {String(i + 1).padStart(2, '0')}
            </span>
          </div>

          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
          <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>

          <span className="mt-1 w-fit rounded-md border border-border/70 px-2 py-0.5 font-mono text-[0.62rem] text-muted-foreground/60">
            {title.toLowerCase().replace(/\s+/g, '-')}
          </span>
        </div>
      ))}
    </div>
  );
};
