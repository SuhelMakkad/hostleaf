// Smoke test: the full mount path (shadow root, styles, App render against the
// mock api) must come up in a DOM without throwing. Fine-grained behavior is
// covered by the anchor/mock suites and the playground.
import { describe, expect, it, vi } from 'vitest';
import { createMockApi } from '../api/mock';
import { mountComments } from '../mount';
import { HINT_DISMISSED_KEY } from '../util';

describe('mountComments', () => {
  it('mounts a shadow root on <html> and renders the FAB once ready', async () => {
    localStorage.clear();
    mountComments({ api: createMockApi() });

    const host = document.querySelector('[data-hostleaf-comments]');
    expect(host).not.toBeNull();
    expect(host!.parentElement).toBe(document.documentElement);
    expect(host!.shadowRoot).not.toBeNull();

    // Preact runs effects on a rAF tick, then the load promise resolves —
    // poll instead of counting ticks.
    await vi.waitFor(() => {
      expect(host!.shadowRoot!.querySelector('.fab')).not.toBeNull();
    });
    expect(host!.shadowRoot!.querySelector('style')!.textContent).toContain('.pin');
  });

  it('shows the onboarding hint until dismissed, then persists the flag', async () => {
    const shadow = document.querySelector('[data-hostleaf-comments]')!.shadowRoot!;
    const hint = shadow.querySelector('.hint');
    expect(hint).not.toBeNull();

    (hint!.querySelector('.btn--hint-ghost') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(shadow.querySelector('.hint')).toBeNull();
    });
    expect(localStorage.getItem(HINT_DISMISSED_KEY)).toBe('1');
  });

  it('is idempotent across repeated loads', () => {
    mountComments({ api: createMockApi() });
    mountComments({ api: createMockApi() });
    expect(document.querySelectorAll('[data-hostleaf-comments]')).toHaveLength(1);
  });
});
