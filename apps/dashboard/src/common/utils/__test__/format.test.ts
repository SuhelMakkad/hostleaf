import { describe, expect, it } from 'vitest';
import { formatBytes, formatRelativeTime } from '@/utils/format';

describe('formatBytes', () => {
  it('returns "0 B" for zero, negative, or non-finite input', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-1)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('0 B');
  });

  it('formats bytes without decimals', () => {
    expect(formatBytes(512)).toBe('512 B');
  });

  it('formats larger units with one decimal place', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024)).toBe('1 MB');
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1 GB');
  });
});

describe('formatRelativeTime', () => {
  it('returns an empty string for invalid dates', () => {
    expect(formatRelativeTime('not-a-date')).toBe('');
  });

  it('formats a recent past time', () => {
    const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
    expect(formatRelativeTime(tenMinutesAgo)).toBe('10 minutes ago');
  });
});
