// `@tanstack/react-store` re-exports the core (`export * from '@tanstack/store'`),
// so we pull `Store` from it too rather than declaring a second direct dep.
import { Store } from '@tanstack/react-store';

/**
 * One file's editing state: the live `draft` and the `baseline` it's compared
 * against to decide dirtiness. `baseline` is the last persisted content (server
 * content on open, or the value of the most recent successful save).
 */
export type FileDraft = { draft: string; baseline: string };

export type EditorState = { drafts: Record<string, FileDraft> };

export function createEditorStore() {
  return new Store<EditorState>({ drafts: {} });
}

export type EditorStore = ReturnType<typeof createEditorStore>;

export const isDirty = (entry: FileDraft | undefined): boolean =>
  entry !== undefined && entry.draft !== entry.baseline;

/**
 * Initialize a file's draft from its persisted content — but only if it isn't
 * already open. A background refetch (or re-selecting an open tab) must never
 * clobber edits in progress, so an existing entry is left untouched.
 */
export function seedDraft(store: EditorStore, path: string, content: string): void {
  if (store.state.drafts[path]) return;
  store.setState((s) => ({
    drafts: { ...s.drafts, [path]: { draft: content, baseline: content } },
  }));
}

export function setDraft(store: EditorStore, path: string, value: string): void {
  store.setState((s) => {
    const entry = s.drafts[path] ?? { draft: value, baseline: value };
    return { drafts: { ...s.drafts, [path]: { ...entry, draft: value } } };
  });
}

/** Advance the baseline to the just-saved content, clearing the dirty flag. */
export function markSaved(store: EditorStore, path: string, content: string): void {
  store.setState((s) => {
    const entry = s.drafts[path];
    return {
      drafts: { ...s.drafts, [path]: { draft: entry?.draft ?? content, baseline: content } },
    };
  });
}

/**
 * Move a file's draft (and its baseline) to a new path — used when the file is
 * renamed, so any unsaved edits and dirty state follow it. No-ops if the file
 * isn't open or the path is unchanged.
 */
export function renameDraft(store: EditorStore, from: string, to: string): void {
  store.setState((s) => {
    const entry = s.drafts[from];
    if (!entry || from === to) return s;
    const next = { ...s.drafts };
    delete next[from];
    next[to] = entry;
    return { drafts: next };
  });
}

/** Forget a file's draft entirely — used when its tab is closed. */
export function dropDraft(store: EditorStore, path: string): void {
  store.setState((s) => {
    if (!s.drafts[path]) return s;
    const next = { ...s.drafts };
    delete next[path];
    return { drafts: next };
  });
}
