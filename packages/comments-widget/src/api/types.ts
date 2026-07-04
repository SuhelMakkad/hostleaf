import type { CommentAnchor, CommentDTO, CommenterDTO } from '../types';

/**
 * The contract between the widget and its backend. Two implementations:
 *  - `createMockApi()` — in-memory + localStorage, powers the playground.
 *  - `createHttpApi()` — the real client for /__hostleaf/api/* (stub for now).
 *
 * Semantics the real backend must match (the mock implements them already):
 *  - `deleteComment` hard-deletes replies and reply-less roots ('deleted');
 *    a root that still has replies is soft-deleted — body blanked, thread
 *    skeleton kept ('softened').
 *  - `updateComment`/`deleteComment` are own-comments-only (enforced server-side
 *    via the signed commenter cookie; the mock checks its stored identity).
 *  - `setResolved` applies to roots only.
 */
export interface CommentsApi {
  /** Identity attached to this browser, if any. */
  getCommenter(): Promise<CommenterDTO | null>;
  /** Create or rename the identity (server keeps the same commenterId). */
  setCommenter(displayName: string): Promise<CommenterDTO>;
  /** Roots + replies for a page, ascending createdAt, including resolved. */
  listComments(path: string): Promise<CommentDTO[]>;
  createComment(input: {
    path: string;
    anchor: CommentAnchor;
    body: string;
    /** Required when no identity exists yet — the backend mints one. */
    displayName?: string;
  }): Promise<CommentDTO>;
  createReply(rootId: string, input: { body: string; displayName?: string }): Promise<CommentDTO>;
  updateComment(id: string, body: string): Promise<CommentDTO>;
  deleteComment(id: string): Promise<'deleted' | 'softened'>;
  setResolved(rootId: string, resolved: boolean): Promise<void>;
}
