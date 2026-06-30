import {
  CheckCircle2,
  Copy,
  FileCode2,
  FileJson,
  FileType2,
  Globe,
  Loader2,
  Lock,
  Users,
} from 'lucide-react';
import { SITE_HOST } from '@/modules/marketing/pages/landing/content';
import { cn } from '@/utils/cn';
import { WindowChrome } from './window-chrome';

const files = [
  { icon: FileCode2, name: 'index.html', size: '12.4 KB', state: 'done' as const },
  { icon: FileType2, name: 'styles.css', size: '4.1 KB', state: 'done' as const },
  { icon: FileJson, name: 'data.json', size: '1.8 KB', state: 'done' as const },
  { icon: FileCode2, name: 'app.js', size: '8.7 KB', state: 'uploading' as const },
];

const visibilities = [
  { icon: Globe, label: 'Public', active: false },
  { icon: Users, label: 'Shared', active: true },
  { icon: Lock, label: 'Private', active: false },
];

// Static, illustrative mock of the full upload → URL flow. Non-interactive.
export const DeployMock = () => {
  return (
    <WindowChrome
      label={`acme-onboarding.${SITE_HOST}`}
      urlBar
      className="mx-auto w-full max-w-2xl"
      trailing={
        <span className="hidden font-mono text-[0.65rem] text-muted-foreground/70 sm:inline">
          v3
        </span>
      }
    >
      <div className="grid gap-px sm:grid-cols-[1.1fr_1fr]">
        {/* Drop zone + file list */}
        <div className="space-y-3 bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between rounded-lg border border-dashed border-border/70 bg-muted/30 px-3 py-2.5">
            <span className="font-mono text-[0.7rem] text-muted-foreground">
              drop files or folder
            </span>
            <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[0.65rem] font-medium text-primary">
              4 files
            </span>
          </div>

          <ul className="space-y-1.5">
            {files.map(({ icon: Icon, name, size, state }) => (
              <li
                key={name}
                className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-background/40 px-2.5 py-2"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="font-mono text-[0.72rem]">{name}</span>
                <span className="ms-auto font-mono text-[0.65rem] text-muted-foreground/70">
                  {size}
                </span>
                {state === 'done' ? (
                  <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                ) : (
                  <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Generate + result */}
        <div className="flex flex-col gap-3 border-t border-border/80 bg-muted/20 p-4 sm:border-s sm:border-t-0 sm:p-5">
          <div className="flex items-center gap-2">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />
            <span className="font-mono text-[0.7rem] text-muted-foreground">generating link…</span>
            <span className="ms-auto font-mono text-[0.65rem] text-muted-foreground/60">0.6s</span>
          </div>

          {/* Live URL with copy */}
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-2">
            <Globe className="size-3.5 shrink-0 text-primary" />
            <span className="truncate font-mono text-[0.72rem]">acme-onboarding.{SITE_HOST}</span>
            <span className="ms-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground">
              <Copy className="size-3" />
            </span>
          </div>

          {/* Visibility toggle */}
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-background p-1">
            {visibilities.map(({ icon: Icon, label, active }) => (
              <span
                key={label}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 font-mono text-[0.65rem]',
                  active
                    ? 'bg-primary font-medium text-primary-foreground'
                    : 'text-muted-foreground'
                )}
              >
                <Icon className="size-3" />
                {label}
              </span>
            ))}
          </div>

          <div className="mt-auto flex items-center gap-1.5 font-mono text-[0.65rem] text-muted-foreground">
            <CheckCircle2 className="size-3 text-primary" />
            shared with engineering@acme
          </div>
        </div>
      </div>
    </WindowChrome>
  );
};
