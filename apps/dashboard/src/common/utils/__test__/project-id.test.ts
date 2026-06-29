import { describe, expect, it } from 'vitest';
import { generateProjectId, PROJECT_ID_LENGTH } from '@/utils/project-id';

describe('generateProjectId', () => {
  it('is a fixed-length, subdomain-safe (lowercase alphanumeric) label', () => {
    for (let i = 0; i < 1000; i++) {
      const id = generateProjectId();
      expect(id).toHaveLength(PROJECT_ID_LENGTH);
      // RFC 1123 DNS label: lowercase letters and digits only, no `_`/`-`.
      expect(id).toMatch(/^[a-z0-9]+$/);
    }
  });

  it('is far shorter than a UUID', () => {
    expect(generateProjectId().length).toBeLessThan(36);
  });

  it('does not collide across many generations', () => {
    const ids = new Set(Array.from({ length: 10_000 }, generateProjectId));
    expect(ids.size).toBe(10_000);
  });
});
