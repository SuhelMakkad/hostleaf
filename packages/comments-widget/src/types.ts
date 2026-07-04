// Wire shapes shared with the (future) Worker API. `CommentAnchor` will become
// the `comments.anchor` jsonb column verbatim, and `CommentDTO` mirrors what
// `/__hostleaf/api/comments` will return — the site surface never exposes a
// commenter's email, only the display name.

export type CommentAnchor = {
  v: 1;
  /** Generated CSS path to the clicked element (see anchor.ts). */
  selector: string;
  /** Click offset within the element's box, as percentages. */
  xPct: number;
  yPct: number;
  /** Fallback when the selector no longer resolves: % of document width… */
  pageXPct: number;
  /** …and absolute px from the document top (heights grow at the bottom, so
   * px-from-top is stabler than a height percentage). */
  pageYPx: number;
  /** First ~40 chars of the element's text, for diagnostics/re-anchoring. */
  textHint?: string;
};

export interface CommenterDTO {
  commenterId: string;
  displayName: string;
}

export interface CommentDTO {
  id: string;
  /** Null for a root (pin) comment; a root's id for replies. */
  parentId: string | null;
  pagePath: string;
  /** Present on roots only. */
  anchor: CommentAnchor | null;
  commenterId: string;
  displayName: string;
  body: string;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string | null;
  /** Roots only; null = open. */
  resolvedAt: string | null;
  /** Soft-deleted root that still has replies (body is blanked). */
  deleted: boolean;
}

export const MAX_BODY_LENGTH = 4000;
export const MAX_DISPLAY_NAME_LENGTH = 60;
