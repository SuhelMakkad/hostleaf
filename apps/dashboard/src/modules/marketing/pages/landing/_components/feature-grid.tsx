import { features } from '@/modules/marketing/content';

// Feature cards styled like real product UI: status dot + monospace label chip.
export const FeatureGrid = () => {
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2">
      {features.map(({ icon: Icon, title, description }, i) => (
        <div
          key={title}
          className="bg-card group relative flex flex-col gap-3 p-6 outline outline-border"
        >
          <div className="flex items-center justify-between">
            <span className="bg-primary/10 text-primary inline-flex size-9 items-center justify-center rounded-lg">
              <Icon className="size-4.5" />
            </span>
            <span className="text-muted-foreground/70 flex items-center gap-1.5 font-mono text-[0.65rem]">
              <span className="bg-primary size-1.5 rounded-full" />
              {String(i + 1).padStart(2, '0')}
            </span>
          </div>

          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
          <p className="text-muted-foreground text-xs leading-relaxed">{description}</p>

          <span className="text-muted-foreground/60 border-border/70 mt-1 w-fit rounded-md border px-2 py-0.5 font-mono text-[0.62rem]">
            {title.toLowerCase().replace(/\s+/g, '-')}
          </span>
        </div>
      ))}
    </div>
  );
};
