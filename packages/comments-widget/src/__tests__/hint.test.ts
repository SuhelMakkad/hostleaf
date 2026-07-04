// Separate file on purpose: mountComments guards on window state, and each
// test file gets a fresh jsdom — this covers the "already dismissed" boot path.
import { describe, expect, it, vi } from 'vitest';
import { createMockApi } from '../api/mock';
import { mountComments } from '../mount';
import { HINT_DISMISSED_KEY } from '../util';

describe('onboarding hint', () => {
  it('does not show when it was dismissed on an earlier visit', async () => {
    localStorage.clear();
    localStorage.setItem(HINT_DISMISSED_KEY, '1');
    mountComments({ api: createMockApi() });

    const shadow = document.querySelector('[data-hostleaf-comments]')!.shadowRoot!;
    await vi.waitFor(() => {
      expect(shadow.querySelector('.fab')).not.toBeNull();
    });
    expect(shadow.querySelector('.hint')).toBeNull();
  });
});
