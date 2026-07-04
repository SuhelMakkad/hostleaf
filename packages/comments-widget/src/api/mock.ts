import {
  MAX_BODY_LENGTH,
  MAX_DISPLAY_NAME_LENGTH,
  type CommentAnchor,
  type CommentDTO,
  type CommenterDTO,
} from '../types';
import type { CommentsApi } from './types';

// Complete in-memory backend persisted to localStorage — powers the playground
// and the semantics tests. Behavior (delete/soften, resolve-roots-only,
// own-comments-only edits) intentionally matches what the Worker API must do,
// so these semantics are pinned by tests before the backend exists.

export const MOCK_COMMENTS_KEY = 'hostleaf-comments-mock:comments';
export const MOCK_IDENTITY_KEY = 'hostleaf-comments-mock:identity';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalizePath(raw: string): string {
  return raw.startsWith('/') ? raw : `/${raw}`;
}

function validBody(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) throw new Error('comment body is required');
  if (trimmed.length > MAX_BODY_LENGTH) throw new Error('comment body too long');
  return trimmed;
}

function validName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('display name is required');
  if (trimmed.length > MAX_DISPLAY_NAME_LENGTH) throw new Error('display name too long');
  return trimmed;
}

export function createMockApi(): CommentsApi {
  const comments = (): CommentDTO[] => load<CommentDTO[]>(MOCK_COMMENTS_KEY, []);
  const identity = (): CommenterDTO | null => load<CommenterDTO | null>(MOCK_IDENTITY_KEY, null);

  /** Resolve the caller's identity, minting/renaming when a name is supplied. */
  const requireIdentity = (displayName?: string): CommenterDTO => {
    let me = identity();
    if (displayName !== undefined) {
      const name = validName(displayName);
      me = { commenterId: me?.commenterId ?? crypto.randomUUID(), displayName: name };
      save(MOCK_IDENTITY_KEY, me);
    }
    if (!me) throw new Error('display name is required for the first comment');
    return me;
  };

  const newComment = (
    me: CommenterDTO,
    input: { pagePath: string; parentId: string | null; anchor: CommentAnchor | null; body: string }
  ): CommentDTO => ({
    id: crypto.randomUUID(),
    parentId: input.parentId,
    pagePath: input.pagePath,
    anchor: input.anchor,
    commenterId: me.commenterId,
    displayName: me.displayName,
    body: validBody(input.body),
    createdAt: new Date().toISOString(),
    updatedAt: null,
    resolvedAt: null,
    deleted: false,
  });

  return {
    async getCommenter() {
      return identity();
    },

    async setCommenter(displayName) {
      return requireIdentity(displayName);
    },

    async listComments(path) {
      const pagePath = normalizePath(path);
      return comments().filter((c) => c.pagePath === pagePath);
    },

    async createComment({ path, anchor, body, displayName }) {
      const me = requireIdentity(displayName);
      const comment = newComment(me, {
        pagePath: normalizePath(path),
        parentId: null,
        anchor,
        body,
      });
      save(MOCK_COMMENTS_KEY, [...comments(), comment]);
      return comment;
    },

    async createReply(rootId, { body, displayName }) {
      const me = requireIdentity(displayName);
      const all = comments();
      const root = all.find((c) => c.id === rootId);
      if (!root || root.parentId !== null || root.deleted) throw new Error('thread not found');
      const reply = newComment(me, {
        pagePath: root.pagePath,
        parentId: rootId,
        anchor: null,
        body,
      });
      save(MOCK_COMMENTS_KEY, [...all, reply]);
      return reply;
    },

    async updateComment(id, body) {
      const me = identity();
      const all = comments();
      const target = all.find((c) => c.id === id && !c.deleted);
      if (!target) throw new Error('comment not found');
      if (!me || target.commenterId !== me.commenterId) throw new Error('not your comment');
      const updated: CommentDTO = {
        ...target,
        body: validBody(body),
        updatedAt: new Date().toISOString(),
      };
      save(
        MOCK_COMMENTS_KEY,
        all.map((c) => (c.id === id ? updated : c))
      );
      return updated;
    },

    async deleteComment(id) {
      const me = identity();
      let all = comments();
      const target = all.find((c) => c.id === id && !c.deleted);
      if (!target) throw new Error('comment not found');
      if (!me || target.commenterId !== me.commenterId) throw new Error('not your comment');

      const isRoot = target.parentId === null;
      const hasReplies = all.some((c) => c.parentId === id);
      if (isRoot && hasReplies) {
        // Keep the thread skeleton: blank the body, mark deleted.
        save(
          MOCK_COMMENTS_KEY,
          all.map((c) => (c.id === id ? { ...c, body: '', deleted: true } : c))
        );
        return 'softened';
      }

      all = all.filter((c) => c.id !== id);
      if (!isRoot) {
        // If this was the last reply under a soft-deleted root, the skeleton
        // has nothing left to hold up — drop the root too.
        const root = all.find((c) => c.id === target.parentId);
        if (root?.deleted && !all.some((c) => c.parentId === root.id)) {
          all = all.filter((c) => c.id !== root.id);
        }
      }
      save(MOCK_COMMENTS_KEY, all);
      return 'deleted';
    },

    async setResolved(rootId, resolved) {
      const all = comments();
      const root = all.find((c) => c.id === rootId);
      if (!root || root.parentId !== null) throw new Error('thread not found');
      save(
        MOCK_COMMENTS_KEY,
        all.map((c) =>
          c.id === rootId ? { ...c, resolvedAt: resolved ? new Date().toISOString() : null } : c
        )
      );
    },
  };
}
