'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@workspace/ui/components/tabs';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { track } from '@/lib/analytics';
import {
  agentSetups,
  mcpSetup,
  type AgentSetup as Setup,
} from '@/modules/marketing/pages/landing/content';
import { WindowChrome } from './window-chrome';

// Inline copy button — mirrors the pattern in live-url.tsx so this component
// stays free of the sonner/Tooltip deps the projects CopyButton pulls in.
const CopyButton = ({ value, agent }: { value: string; agent: Setup['id'] }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      track('mcp_setup_copied', { agent });
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context) — fail silently.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? 'Copied' : 'Copy snippet'}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground"
    >
      {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
    </button>
  );
};

// "Add Hostleaf to your AI agent" — tabbed, copy-paste MCP setup per agent.
export const AgentSetup = () => {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <Tabs defaultValue={agentSetups[0]?.id} className="gap-5">
        <TabsList className="mx-auto">
          {agentSetups.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        {agentSetups.map(({ id, file, code, after }) => (
          <TabsContent key={id} value={id} className="space-y-3">
            <WindowChrome label={file} trailing={<CopyButton value={code} agent={id} />}>
              <pre className="overflow-x-auto bg-card p-4 font-mono text-xs leading-relaxed text-foreground sm:p-5">
                {code}
              </pre>
            </WindowChrome>
            {after ? (
              <p className="px-1 text-xs leading-relaxed text-muted-foreground">{after}</p>
            ) : null}
          </TabsContent>
        ))}
      </Tabs>

      <p className="mx-auto mt-6 max-w-md text-center text-xs leading-relaxed text-muted-foreground">
        {mcpSetup.note}
      </p>
    </div>
  );
};
