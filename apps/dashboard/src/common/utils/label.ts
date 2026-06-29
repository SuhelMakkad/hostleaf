/**
 * Label names are short, human-chosen tags. Unlike subdomains they aren't DNS
 * labels, so the rules are looser: any visible characters are fine, we just cap
 * the length and collapse whitespace so two labels can't differ by spacing
 * alone. Names are stored already-normalized; uniqueness is case-insensitive.
 */
import { customAlphabet } from 'nanoid';

/** Min/max display length of a label name (post-normalization). */
export const LABEL_NAME_MIN_LENGTH = 1;
export const LABEL_NAME_MAX_LENGTH = 32;

export type LabelError = 'empty' | 'too_long';

const MESSAGES: Record<LabelError, string> = {
  empty: 'Label name cannot be empty.',
  too_long: `Label name must be at most ${LABEL_NAME_MAX_LENGTH} characters.`,
};

/** Human-readable message for a {@link LabelError}. */
export const labelErrorMessage = (error: LabelError): string => MESSAGES[error];

/**
 * Canonical form for storage and comparison: trim, collapse internal runs of
 * whitespace to a single space, and lowercase so `Bug`/`bug ` collide.
 */
export const normalizeLabelName = (input: string): string =>
  input.trim().replace(/\s+/g, ' ').toLowerCase();

/** Validate a (already-normalized) label name. Returns `null` when valid. */
export const validateLabelName = (name: string): LabelError | null => {
  if (name.length < LABEL_NAME_MIN_LENGTH) return 'empty';
  if (name.length > LABEL_NAME_MAX_LENGTH) return 'too_long';
  return null;
};

// Labels don't need DNS-safe ids (they never appear in a URL); a short opaque
// id is enough. Mirror the project-id alphabet for visual consistency.
const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12);

/** Generate a short opaque label id. */
export const generateLabelId = (): string => nano();
