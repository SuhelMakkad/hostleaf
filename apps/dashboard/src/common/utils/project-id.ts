import { customAlphabet } from 'nanoid';

/**
 * Project ids double as DNS subdomain labels (`<id>.previews.hostleaf.cloud`)
 * and object-store prefixes (`<bucket>/<id>/<path>` in R2), so the alphabet is
 * restricted to lowercase letters and digits — RFC 1123 label-safe, with none
 * of nanoid's default `_`/`-`/uppercase characters that DNS would reject or
 * case-fold. 12 chars over a 36-symbol alphabet (~62 bits) keeps URLs short
 * while leaving collisions astronomically unlikely for this tool's scale.
 */
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
export const PROJECT_ID_LENGTH = 12;

const nano = customAlphabet(ALPHABET, PROJECT_ID_LENGTH);

/** Generate a short, subdomain-safe project id. */
export const generateProjectId = (): string => nano();
