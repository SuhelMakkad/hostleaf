/**
 * Initials for an avatar bubble: first + last letters of a full name, else the
 * first two characters of the value (e.g. an email). Always uppercased.
 */
export function initials(value: string): string {
  const parts = value.trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : value.slice(0, 2);
  return letters.toUpperCase();
}
