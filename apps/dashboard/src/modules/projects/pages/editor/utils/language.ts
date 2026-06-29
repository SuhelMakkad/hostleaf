/**
 * Map a file extension to a Monaco language id, and decide whether a file is
 * editable text. The editable set MUST mirror EDITABLE_EXTENSIONS in
 * `@/lib/storage` so the client never opens something the server can't save.
 */
const LANGUAGES: Record<string, string> = {
  '.html': 'html',
  '.htm': 'html',
  '.css': 'css',
  '.js': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.json': 'json',
  '.map': 'json',
  '.webmanifest': 'json',
  '.svg': 'xml',
  '.xml': 'xml',
  '.csv': 'plaintext',
  '.txt': 'plaintext',
};

const EDITABLE = new Set(Object.keys(LANGUAGES));

const extOf = (p: string): string => {
  const slash = p.lastIndexOf('/');
  const name = slash === -1 ? p : p.slice(slash + 1);
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot).toLowerCase();
};

/** Whether a path's content is text the editor can open and save back. */
export const isEditableExt = (p: string): boolean => EDITABLE.has(extOf(p));

/** Monaco language id for a path, defaulting to plain text. */
export const languageFor = (p: string): string => LANGUAGES[extOf(p)] ?? 'plaintext';
