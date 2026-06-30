'use client';

import { Check, Copy, Globe } from 'lucide-react';
import { useState } from 'react';

// Live link + copy button used in the chat mock. Opens the hosted demo in a new
// tab and copies the full URL to the clipboard.
export const LiveUrl = ({ host }: { host: string }) => {
  const [copied, setCopied] = useState(false);
  const href = `https://${host}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context) — fail silently.
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-2">
      <Globe className="size-3.5 shrink-0 text-primary" />
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="truncate font-mono text-[0.72rem] hover:underline"
      >
        {host}
      </a>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Copied' : 'Copy URL'}
        className="ms-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:text-foreground"
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
      </button>
    </div>
  );
};
