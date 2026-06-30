import { Bot, CheckCircle2, FolderPlus, Upload, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SITE_HOST } from '@/modules/marketing/pages/landing/content';
import { LiveUrl } from './live-url';
import { WindowChrome } from './window-chrome';

// MCP tool calls the agent makes, shown as little tool-use cards.
const toolCalls: { icon: LucideIcon; name: string; detail: string }[] = [
  { icon: FolderPlus, name: 'create_project', detail: 'q3-onboarding' },
  { icon: Upload, name: 'upload_file', detail: '3 files · 27 KB' },
  { icon: Users, name: 'set_visibility', detail: 'shared · team only' },
];

// Static, illustrative chat: a person asks their AI agent to host a folder and
// the agent does it through the Hostleaf MCP server. Non-interactive.
export const ChatMock = () => {
  return (
    <WindowChrome
      label="hostleaf · mcp"
      className="mx-auto w-full max-w-2xl"
      trailing={
        <span className="hidden rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[0.6rem] font-medium text-primary sm:inline">
          connected
        </span>
      }
    >
      <div className="space-y-4 bg-card p-4 sm:p-6">
        {/* User asks in plain language. */}
        <div className="flex justify-end">
          <p className="max-w-[82%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm leading-relaxed text-primary-foreground">
            Host this folder for our Q3 onboarding demo and keep it to the team.
          </p>
        </div>

        {/* Agent replies and runs the tools. */}
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 grid size-7 shrink-0 place-content-center rounded-lg bg-primary/10 text-primary">
            <Bot className="size-4" />
          </span>

          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm leading-relaxed text-foreground">
              On it — creating the project, uploading your files, and locking it to the team.
            </p>

            {/* MCP tool-use cards. */}
            <ul className="space-y-1.5">
              {toolCalls.map(({ icon: Icon, name, detail }) => (
                <li
                  key={name}
                  className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-background/40 px-2.5 py-2"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="font-mono text-[0.72rem]">{name}</span>
                  <span className="ms-auto truncate font-mono text-[0.65rem] text-muted-foreground/70">
                    {detail}
                  </span>
                  <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                </li>
              ))}
            </ul>

            {/* Final answer with the live link. */}
            <p className="text-sm leading-relaxed text-foreground">Done. It&apos;s live here:</p>
            <LiveUrl host={`q3-onboarding.${SITE_HOST}`} />
            <p className="flex items-center gap-1.5 font-mono text-[0.65rem] text-muted-foreground">
              <CheckCircle2 className="size-3 text-primary" />
              shared with engineering@acme — nobody else can open it
            </p>
          </div>
        </div>
      </div>
    </WindowChrome>
  );
};
