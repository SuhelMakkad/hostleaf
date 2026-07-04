import type { CommentsApi } from './types';

// STUB — the real client lands with the Worker API (see docs/plan: "Deferred").
// The endpoint constants are the agreed contract; this file is the only widget
// code that changes when the backend ships. Identity is a signed HttpOnly
// cookie minted by the Worker, so requests just need `credentials: 'include'`
// semantics (same-origin fetch defaults suffice).

export const API_BASE = '/__hostleaf/api';

export const ENDPOINTS = {
  commenter: `${API_BASE}/commenter`,
  comments: `${API_BASE}/comments`,
  replies: (rootId: string) => `${API_BASE}/comments/${rootId}/replies`,
  comment: (id: string) => `${API_BASE}/comments/${id}`,
  resolve: (rootId: string) => `${API_BASE}/comments/${rootId}/resolve`,
} as const;

function notImplemented(): never {
  throw new Error('comments http api not implemented yet');
}

export function createHttpApi(): CommentsApi {
  return {
    async getCommenter() {
      notImplemented();
    },
    async setCommenter() {
      notImplemented();
    },
    async listComments() {
      notImplemented();
    },
    async createComment() {
      notImplemented();
    },
    async createReply() {
      notImplemented();
    },
    async updateComment() {
      notImplemented();
    },
    async deleteComment() {
      notImplemented();
    },
    async setResolved() {
      notImplemented();
    },
  };
}
