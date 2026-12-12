// Single source of copy/data for all landing variants. No JSX — importable by
// both server and client components. Pricing lives in pricing-features.ts.
import type { LucideIcon } from 'lucide-react';
import { Bot, Globe, Lock, PencilLine, Zap } from 'lucide-react';
import { BRAND_NAME } from '@/constants/brand';

export { BRAND_NAME };
export const SITE_HOST = 'hostleaf.cloud';

// Remote MCP endpoint. Single source for the host so snippets stay in sync.
export const MCP_URL = `https://${SITE_HOST}/api/mcp`;

export const hero = {
  title: 'From HTML file to a link your team can open.',
  subtitle:
    'Drop a folder or a single file and Hostleaf gives you a shareable URL in seconds. Keep it public, lock it to your team, or invite specific people.',
  primaryCta: { label: 'Start free', href: '/signup' },
  secondaryCta: { label: 'See pricing', href: '#pricing' },
};

export type Feature = { icon: LucideIcon; title: string; description: string };

export const features: Feature[] = [
  {
    icon: Zap,
    title: 'Instant deploys',
    description:
      'Drop a folder or zip and your site is live on a real URL in seconds — no build step.',
  },
  {
    icon: Lock,
    title: 'Private by choice',
    description:
      'Public, team-only, or invite specific emails. The right people see it; nobody else does.',
  },
  {
    icon: Globe,
    title: 'Custom subdomains',
    description: `Pick a memorable name at ${SITE_HOST} and rename it whenever the project does.`,
  },
  {
    icon: PencilLine,
    title: 'Edit in the browser',
    description: 'Tweak HTML, CSS, and JS inline — changes go live without a redeploy.',
  },
  {
    icon: Bot,
    title: 'Built for AI agents',
    description:
      'Connect over MCP and let Claude — or any agent — create projects, push files, and manage sharing for you.',
  },
];

// "Add Hostleaf to your AI agent" — copy-paste setup, one tab per agent.
export const mcpSetup = {
  eyebrow: 'connect',
  title: 'Add Hostleaf to your AI agent.',
  subtitle:
    'Hostleaf runs a remote MCP server. Point your agent at it, sign in once, and it can create projects, push files, and manage sharing for you.',
  note: 'No API key to copy — your agent opens a browser to sign in on first use, with the same permissions and billing as the dashboard.',
};

export type AgentSetup = {
  /** Tab value + key. */
  id: 'claude-code' | 'cursor' | 'codex' | 'other';
  /** Tab label. */
  label: string;
  /** Shown in the snippet window title bar (filename or context). */
  file: string;
  /** Copy-paste snippet. */
  code: string;
  /** One-line follow-up step shown under the snippet. */
  after?: string;
};

export const agentSetups: AgentSetup[] = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    file: 'terminal',
    code: `claude mcp add --transport http hostleaf ${MCP_URL}`,
    after: 'Then run /mcp inside Claude Code and choose Authenticate to sign in.',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    file: '.cursor/mcp.json',
    code: `{
  "mcpServers": {
    "hostleaf": { "url": "${MCP_URL}" }
  }
}`,
    after: 'Cursor opens a browser to sign in the first time the tools are used.',
  },
  {
    id: 'codex',
    label: 'Codex CLI',
    file: '~/.codex/config.toml',
    code: `[mcp_servers.hostleaf]
url = "${MCP_URL}"`,
    after: `Needs a recent Codex with streamable-HTTP support. On older versions bridge with: npx -y mcp-remote ${MCP_URL}`,
  },
  {
    id: 'other',
    label: 'Other',
    file: 'any MCP client',
    code: `Server URL:  ${MCP_URL}
Transport:   Streamable HTTP
Auth:        OAuth 2.1 (sign in when prompted)`,
    after: `Stdio-only client? Bridge with: npx -y mcp-remote ${MCP_URL}`,
  },
];

export const navLinks = [
  { label: 'Features', href: '#features' },
  { label: 'MCP', href: '#mcp' },
  { label: 'Pricing', href: '#pricing' },
];

export const closing = {
  title: 'Stop emailing zip files.',
  subtitle: 'Give your team one link instead. Start free, upgrade when you outgrow it.',
  cta: { label: 'Start free', href: '/signup' },
};

export const footerTagline =
  'Static site hosting for internal demos, POCs, and previews. From HTML file to live URL in seconds.';
