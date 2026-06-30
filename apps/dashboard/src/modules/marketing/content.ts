// Single source of copy/data for all landing variants. No JSX — importable by
// both server and client components. Pricing lives in pricing-features.ts.
import type { LucideIcon } from 'lucide-react';
import { Globe, Lock, PencilLine, Share2, Upload, Zap } from 'lucide-react';
import { BRAND_NAME } from '@/constants/brand';

export { BRAND_NAME };
export const SITE_HOST = 'hostleaf.cloud';

export const hero = {
  eyebrow: 'Static hosting for internal teams',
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
];

export type Step = { icon: LucideIcon; title: string; description: string };

export const steps: Step[] = [
  { icon: Upload, title: 'Upload', description: 'Drag in your static files or a zip.' },
  { icon: Zap, title: 'Get a URL', description: `We host it at a name.${SITE_HOST} link.` },
  { icon: Share2, title: 'Share', description: 'Send the link — set who can open it.' },
];

export const navLinks = [
  { label: 'Features', href: '#features' },
  { label: 'Pricing', href: '#pricing' },
];

export const closing = {
  title: 'Stop emailing zip files.',
  subtitle: 'Give your team one link instead. Start free, upgrade when you outgrow it.',
  cta: { label: 'Start free', href: '/signup' },
};

export const footerTagline =
  'Static site hosting for internal demos, POCs, and previews. From HTML file to live URL in seconds.';
