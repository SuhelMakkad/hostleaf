import { describe, expect, it } from 'vitest';
import { RESERVED_SUBDOMAINS } from '@/constants/subdomain';
import {
  normalizeSubdomain,
  parseSubdomain,
  slugifySubdomain,
  SUBDOMAIN_MAX_LENGTH,
  validateSubdomain,
} from '@/utils/subdomain';

describe('normalizeSubdomain', () => {
  it('trims and lowercases', () => {
    expect(normalizeSubdomain('  My-Checkout  ')).toBe('my-checkout');
  });
});

describe('validateSubdomain', () => {
  it('accepts valid RFC 1123 labels', () => {
    for (const ok of [
      'abc',
      'my-checkout',
      'a1b2c3',
      'checkout-v2',
      'x'.repeat(SUBDOMAIN_MAX_LENGTH),
    ]) {
      expect(validateSubdomain(ok), ok).toBeNull();
    }
  });

  it('rejects labels that are too short or too long', () => {
    expect(validateSubdomain('ab')).toBe('too_short');
    expect(validateSubdomain('x'.repeat(SUBDOMAIN_MAX_LENGTH + 1))).toBe('too_long');
  });

  it('rejects leading/trailing and double hyphens', () => {
    expect(validateSubdomain('-abc')).toBe('leading_or_trailing_hyphen');
    expect(validateSubdomain('abc-')).toBe('leading_or_trailing_hyphen');
    expect(validateSubdomain('a--b')).toBe('double_hyphen');
  });

  it('rejects invalid characters', () => {
    for (const bad of ['ab_c', 'ab.c', 'AbC', 'ab c', 'café']) {
      expect(validateSubdomain(bad), bad).toBe('invalid_chars');
    }
  });

  it('rejects reserved labels', () => {
    for (const reserved of RESERVED_SUBDOMAINS) {
      expect(validateSubdomain(reserved), reserved).toBe('reserved');
    }
  });
});

describe('parseSubdomain', () => {
  it('normalizes before validating', () => {
    expect(parseSubdomain('  My-Checkout ')).toEqual({ value: 'my-checkout', error: null });
    expect(parseSubdomain(' API ')).toEqual({ value: 'api', error: 'reserved' });
  });
});

describe('slugifySubdomain', () => {
  it('lowercases and hyphenates a free-form name', () => {
    expect(slugifySubdomain('Checkout Redesign')).toBe('checkout-redesign');
  });

  it('collapses punctuation runs and trims edge hyphens', () => {
    expect(slugifySubdomain('  --Hello, World!!  ')).toBe('hello-world');
    expect(slugifySubdomain('a___b   c')).toBe('a-b-c');
  });

  it('strips accents rather than splitting the word', () => {
    expect(slugifySubdomain('Motörhead')).toBe('motorhead');
    expect(slugifySubdomain('Café')).toBe('cafe');
  });

  it('clips to the max length without a trailing hyphen', () => {
    const slug = slugifySubdomain('x'.repeat(SUBDOMAIN_MAX_LENGTH) + ' y');
    expect(slug.length).toBe(SUBDOMAIN_MAX_LENGTH);
    expect(slug.endsWith('-')).toBe(false);
  });

  it('returns an empty string when nothing usable remains', () => {
    expect(slugifySubdomain('   ')).toBe('');
    expect(slugifySubdomain('!!!')).toBe('');
  });

  it('produces output that passes validation for a normal name', () => {
    expect(validateSubdomain(slugifySubdomain('My Cool Project'))).toBeNull();
  });
});
