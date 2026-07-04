// Playground harness: the widget mounted exactly like production, but against
// the localStorage mock backend — plus a small toolbar (part of the "page",
// not the widget) to reset data and swap identities.
import { createMockApi, MOCK_COMMENTS_KEY, MOCK_IDENTITY_KEY } from '../src/api/mock';
import { mountComments } from '../src/mount';
import type { CommenterDTO } from '../src/types';

mountComments({ api: createMockApi() });

/** Second identity slot: "Switch identity" swaps it with the active one. */
const ALT_IDENTITY_KEY = `${MOCK_IDENTITY_KEY}:alt`;

function currentName(): string {
  try {
    const raw = localStorage.getItem(MOCK_IDENTITY_KEY);
    return raw ? (JSON.parse(raw) as CommenterDTO).displayName : 'anonymous';
  } catch {
    return 'anonymous';
  }
}

function toolbar(): void {
  const bar = document.createElement('div');
  bar.style.cssText =
    'position:fixed;top:12px;left:12px;z-index:2147482000;display:flex;gap:8px;align-items:center;' +
    'background:#18181b;color:#fff;border-radius:10px;padding:8px 12px;' +
    'font:12px -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);';

  const label = document.createElement('span');
  label.textContent = `you: ${currentName()}`;
  bar.appendChild(label);

  const button = (text: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText =
      'background:#3f3f46;color:#fff;border:none;border-radius:6px;padding:4px 8px;' +
      'font:inherit;cursor:pointer;';
    b.onclick = onClick;
    bar.appendChild(b);
  };

  button('Switch identity', () => {
    const active = localStorage.getItem(MOCK_IDENTITY_KEY);
    const alt = localStorage.getItem(ALT_IDENTITY_KEY);
    if (active) localStorage.setItem(ALT_IDENTITY_KEY, active);
    else localStorage.removeItem(ALT_IDENTITY_KEY);
    if (alt) localStorage.setItem(MOCK_IDENTITY_KEY, alt);
    else localStorage.removeItem(MOCK_IDENTITY_KEY);
    location.reload();
  });

  button('Reset data', () => {
    localStorage.removeItem(MOCK_COMMENTS_KEY);
    localStorage.removeItem(MOCK_IDENTITY_KEY);
    localStorage.removeItem(ALT_IDENTITY_KEY);
    location.reload();
  });

  for (const [name, href] of [
    ['landing', '/index.html'],
    ['article', '/article.html'],
    ['edge', '/edge.html'],
  ] as const) {
    const a = document.createElement('a');
    a.textContent = name;
    a.href = href;
    a.style.cssText = 'color:#93c5fd;text-decoration:none;';
    bar.appendChild(a);
  }

  document.body.appendChild(bar);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', toolbar, { once: true });
} else {
  toolbar();
}
