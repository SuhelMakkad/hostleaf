/**
 * Subdomain labels are user-chosen DNS labels served at `<subdomain>.<host>`
 * (see {@link import('./site-url').siteUrl}). They are decoupled from a
 * project's immutable `id` (which remains the object-store prefix), so they can be
 * picked at creation time and changed later. These rules keep a label both
 * DNS-valid and unambiguous.
 */

import { RESERVED_SUBDOMAINS } from '@/constants/subdomain';

/** Min/max label length. RFC 1123 caps a DNS label at 63 chars; we require a
 *  floor of 3 to avoid land-grabbing single characters and to leave the very
 *  short space for future system use. */
export const SUBDOMAIN_MIN_LENGTH = 3;
export const SUBDOMAIN_MAX_LENGTH = 63;

// RFC 1123 label: starts and ends with [a-z0-9], inner chars may include
// hyphens. Length is checked separately so we can give a precise message.
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export type SubdomainError =
  | 'too_short'
  | 'too_long'
  | 'invalid_chars'
  | 'leading_or_trailing_hyphen'
  | 'double_hyphen'
  | 'reserved';

const MESSAGES: Record<SubdomainError, string> = {
  too_short: `Subdomain must be at least ${SUBDOMAIN_MIN_LENGTH} characters.`,
  too_long: `Subdomain must be at most ${SUBDOMAIN_MAX_LENGTH} characters.`,
  invalid_chars: 'Use only lowercase letters, numbers, and hyphens.',
  leading_or_trailing_hyphen: 'Subdomain cannot start or end with a hyphen.',
  double_hyphen: 'Subdomain cannot contain consecutive hyphens.',
  reserved: 'That subdomain is reserved.',
};

/** Human-readable message for a {@link SubdomainError}. */
export const subdomainErrorMessage = (error: SubdomainError): string => MESSAGES[error];

/** Lowercase and trim a candidate so validation and storage are canonical. */
export const normalizeSubdomain = (input: string): string => input.trim().toLowerCase();

/**
 * Validate a (already-normalized) subdomain label. Returns `null` when valid,
 * otherwise the first failing rule. Callers should `normalizeSubdomain` first.
 */
export const validateSubdomain = (subdomain: string): SubdomainError | null => {
  if (RESERVED_SUBDOMAINS.has(subdomain)) return 'reserved';
  if (subdomain.length < SUBDOMAIN_MIN_LENGTH) return 'too_short';
  if (subdomain.length > SUBDOMAIN_MAX_LENGTH) return 'too_long';
  if (subdomain.startsWith('-') || subdomain.endsWith('-')) return 'leading_or_trailing_hyphen';
  // `--` is valid DNS but reserved for IDN punycode (`xn--`) and reads as a
  // typo; disallow to keep labels unambiguous.
  if (subdomain.includes('--')) return 'double_hyphen';
  if (!LABEL_RE.test(subdomain)) return 'invalid_chars';
  return null;
};

/** Convenience: normalize then validate, returning `{ value, error }`. */
export const parseSubdomain = (input: string): { value: string; error: SubdomainError | null } => {
  const value = normalizeSubdomain(input);
  return { value, error: validateSubdomain(value) };
};

/**
 * Best-effort conversion of a free-form project name into a subdomain label:
 * strip accents, lowercase, collapse every run of non-`[a-z0-9]` characters to
 * a single hyphen, drop leading/trailing hyphens, and clip to
 * {@link SUBDOMAIN_MAX_LENGTH}. Used to seed the create form's subdomain from
 * the name. The result is never guaranteed valid (e.g. a 1–2 char name yields a
 * too-short label, and `API` yields the reserved `api`), so callers must still
 * {@link validateSubdomain} and fall back to a random URL when it does not pass.
 */
export const slugifySubdomain = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // strip combining diacritical marks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SUBDOMAIN_MAX_LENGTH)
    .replace(/-+$/g, ''); // a mid-hyphen clip can leave a trailing hyphen
