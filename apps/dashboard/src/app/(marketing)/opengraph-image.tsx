import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SEO } from '@/utils/seo';

export const alt = `${SEO.siteName} — ${SEO.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Dark violet palette from packages/ui/src/styles/themes/violet.css resolved to
// hex — Satori can't read CSS variables.
const palette = {
  background: '#0b090d',
  foreground: '#fafafa',
  muted: '#a69faa',
  faint: '#6f6875',
  primary: '#9600f1',
  primaryLight: '#c96cff',
  primaryLighter: '#dea5ff',
  ring: '#b635ff',
};

// Display copy for the illustration. The headline mirrors SEO.tagline split
// across two lines; keep them in sync if the tagline changes.
const DEMO_HOST = 'demo.hostleaf.cloud';

const TerminalIcon = ({ size: iconSize }: { size: number }) => (
  <svg
    width={iconSize}
    height={iconSize}
    viewBox="0 0 24 24"
    fill="none"
    stroke="#ffffff"
    strokeWidth={2.4}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="4 17 10 11 4 5" />
    <line x1="12" y1="19" x2="20" y2="19" />
  </svg>
);

const CheckIcon = ({ size: iconSize }: { size: number }) => (
  <svg
    width={iconSize}
    height={iconSize}
    viewBox="0 0 24 24"
    fill="none"
    stroke={palette.primaryLight}
    strokeWidth={2.6}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const GlobeIcon = ({ size: iconSize }: { size: number }) => (
  <svg
    width={iconSize}
    height={iconSize}
    viewBox="0 0 24 24"
    fill="none"
    stroke={palette.primaryLight}
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
    <path d="M2 12h20" />
  </svg>
);

export default async function Image() {
  // process.cwd() is apps/dashboard during build; the image is statically
  // generated, so these reads happen once at build time.
  const fontsDir = join(process.cwd(), 'src/assets/fonts');
  const [geistSemiBold, geistMonoRegular, geistMonoMedium] = await Promise.all([
    readFile(join(fontsDir, 'Geist-SemiBold.ttf')),
    readFile(join(fontsDir, 'GeistMono-Regular.ttf')),
    readFile(join(fontsDir, 'GeistMono-Medium.ttf')),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: palette.background,
        fontFamily: 'Geist Mono',
      }}
    >
      {/* Blueprint grid, echoing the landing hero background */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.055) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
      {/* Violet glow + vignette so the grid fades toward the edges */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 82% -12%, rgba(150,0,241,0.32), transparent 52%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 38%, transparent 42%, rgba(11,9,13,0.88) 100%)',
        }}
      />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          padding: '46px 72px 0',
        }}
      >
        {/* Header: brand mark left, host right */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: `linear-gradient(135deg, ${palette.ring}, ${palette.primary})`,
                boxShadow: '0 0 26px rgba(150,0,241,0.55)',
              }}
            >
              <TerminalIcon size={24} />
            </div>
            <div style={{ display: 'flex', fontFamily: 'Geist', fontSize: 31, fontWeight: 600 }}>
              <span style={{ color: palette.foreground, letterSpacing: -0.5 }}>{SEO.siteName}</span>
              <span style={{ color: palette.primaryLight }}>_</span>
            </div>
          </div>
          <span style={{ fontSize: 20, color: palette.muted }}>hostleaf.cloud</span>
        </div>

        {/* Eyebrow */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 52 }}>
          <span style={{ fontSize: 19, fontWeight: 500, color: palette.ring }}>$</span>
          <span
            style={{
              fontSize: 17,
              fontWeight: 500,
              letterSpacing: 5,
              textTransform: 'uppercase',
              color: palette.primaryLight,
            }}
          >
            static site hosting
          </span>
        </div>

        {/* Headline — SEO.tagline with "a link" set as a literal hyperlink */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 14,
            fontFamily: 'Geist',
            fontWeight: 600,
            fontSize: 72,
            lineHeight: 1.14,
            letterSpacing: -2,
            color: palette.foreground,
          }}
        >
          <span>Share static sites</span>
          <div style={{ display: 'flex' }}>
            <span>with</span>
            <span
              style={{
                marginLeft: 20,
                color: palette.primaryLight,
                borderBottom: `5px solid rgba(182,53,255,0.65)`,
              }}
            >
              a link.
            </span>
          </div>
        </div>
      </div>

      {/* Terminal window — deploy resolving to a live URL, cropped at the bottom */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 72,
          top: 370,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 18,
          border: '1px solid rgba(255,255,255,0.14)',
          background: 'rgba(22,16,25,0.9)',
          boxShadow: '0 -12px 90px rgba(150,0,241,0.28), 0 8px 40px rgba(0,0,0,0.5)',
        }}
      >
        {/* Title bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '13px 24px',
            borderBottom: '1px solid rgba(255,255,255,0.09)',
          }}
        >
          <div style={{ display: 'flex', gap: 9 }}>
            <div style={{ width: 13, height: 13, borderRadius: 999, background: '#ff5f57' }} />
            <div style={{ width: 13, height: 13, borderRadius: 999, background: '#febc2e' }} />
            <div style={{ width: 13, height: 13, borderRadius: 999, background: '#28c840' }} />
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              margin: '0 auto',
              padding: '5px 16px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.1)',
              background: 'rgba(255,255,255,0.04)',
            }}
          >
            <GlobeIcon size={15} />
            <span style={{ fontSize: 16, color: palette.muted }}>{DEMO_HOST}</span>
          </div>
          <span style={{ fontSize: 15, color: palette.faint }}>v3</span>
        </div>

        {/* Session */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 15,
            padding: '23px 30px 60px',
            fontSize: 25,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ color: palette.ring, fontWeight: 500 }}>$</span>
            <span style={{ color: '#ece8ef' }}>hostleaf deploy</span>
            <span style={{ color: palette.muted }}>./demo</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <CheckIcon size={22} />
            <span style={{ color: palette.muted }}>4 files uploaded</span>
            <span style={{ color: palette.faint }}>· 0.8s</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 4 }}>
            <div
              style={{
                width: 11,
                height: 11,
                borderRadius: 999,
                background: '#28c840',
                boxShadow: '0 0 12px rgba(40,200,64,0.8)',
              }}
            />
            <span style={{ color: '#28c840' }}>live</span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 11,
                padding: '9px 18px',
                borderRadius: 12,
                background: 'rgba(150,0,241,0.14)',
                border: '1px solid rgba(182,53,255,0.45)',
              }}
            >
              <GlobeIcon size={20} />
              <span style={{ fontSize: 26, fontWeight: 500, color: palette.primaryLighter }}>
                https://{DEMO_HOST}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Geist', data: geistSemiBold, style: 'normal', weight: 600 },
        { name: 'Geist Mono', data: geistMonoRegular, style: 'normal', weight: 400 },
        { name: 'Geist Mono', data: geistMonoMedium, style: 'normal', weight: 500 },
      ],
    }
  );
}
