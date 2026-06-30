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
import { cn } from '@/utils/cn';
import { SITE_HOST } from '@/modules/marketing/content';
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
        <span className="text-muted-foreground/70 hidden font-mono text-[0.65rem] sm:inline">
          v3
        </span>
      }
    >
      <div className="grid gap-px sm:grid-cols-[1.1fr_1fr]">
        {/* Drop zone + file list */}
        <div className="bg-card space-y-3 p-4 sm:p-5">
          <div className="border-border/70 bg-muted/30 flex items-center justify-between rounded-lg border border-dashed px-3 py-2.5">
            <span className="text-muted-foreground font-mono text-[0.7rem]">
              drop files or folder
            </span>
            <span className="text-primary bg-primary/10 rounded px-1.5 py-0.5 font-mono text-[0.65rem] font-medium">
              4 files
            </span>
          </div>

          <ul className="space-y-1.5">
            {files.map(({ icon: Icon, name, size, state }) => (
              <li
                key={name}
                className="border-border/60 bg-background/40 flex items-center gap-2.5 rounded-lg border px-2.5 py-2"
              >
                <Icon className="text-muted-foreground size-4 shrink-0" />
                <span className="font-mono text-[0.72rem]">{name}</span>
                <span className="text-muted-foreground/70 ms-auto font-mono text-[0.65rem]">
                  {size}
                </span>
                {state === 'done' ? (
                  <CheckCircle2 className="text-primary size-3.5 shrink-0" />
                ) : (
                  <Loader2 className="text-muted-foreground size-3.5 shrink-0 animate-spin" />
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Generate + result */}
        <div className="bg-muted/20 border-border/80 flex flex-col gap-3 border-t p-4 sm:border-t-0 sm:border-s sm:p-5">
          <div className="flex items-center gap-2">
            <span className="bg-primary size-1.5 animate-pulse rounded-full" />
            <span className="text-muted-foreground font-mono text-[0.7rem]">
              generating link…
            </span>
            <span className="text-muted-foreground/60 ms-auto font-mono text-[0.65rem]">
              0.6s
            </span>
          </div>

          {/* Live URL with copy */}
          <div className="border-border bg-background flex items-center gap-2 rounded-lg border px-2.5 py-2">
            <Globe className="text-primary size-3.5 shrink-0" />
            <span className="truncate font-mono text-[0.72rem]">
              acme-onboarding.{SITE_HOST}
            </span>
            <span className="border-border text-muted-foreground hover:text-foreground ms-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md border">
              <Copy className="size-3" />
            </span>
          </div>

          {/* Visibility toggle */}
          <div className="border-border bg-background grid grid-cols-3 gap-1 rounded-lg border p-1">
            {visibilities.map(({ icon: Icon, label, active }) => (
              <span
                key={label}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 font-mono text-[0.65rem]',
                  active
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'text-muted-foreground'
                )}
              >
                <Icon className="size-3" />
                {label}
              </span>
            ))}
          </div>

          <div className="text-muted-foreground mt-auto flex items-center gap-1.5 font-mono text-[0.65rem]">
            <CheckCircle2 className="text-primary size-3" />
            shared with engineering@acme
          </div>
        </div>
      </div>
    </WindowChrome>
  );
};
