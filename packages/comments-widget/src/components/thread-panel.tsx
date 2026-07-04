import { useState } from 'preact/hooks';
import type { CommentDTO, CommenterDTO } from '../types';
import { hueFor, initials, timeAgo } from '../util';
import { Composer } from './composer';

interface ThreadPanelProps {
  root: CommentDTO;
  replies: CommentDTO[];
  me: CommenterDTO | null;
  left: number;
  top: number;
  onReply: (body: string, displayName?: string) => Promise<void>;
  onEdit: (id: string, body: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleResolved: () => Promise<void>;
  onClose: () => void;
}

export function ThreadPanel({
  root,
  replies,
  me,
  left,
  top,
  onReply,
  onEdit,
  onDelete,
  onToggleResolved,
  onClose,
}: ThreadPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const resolved = root.resolvedAt !== null;

  const row = (comment: CommentDTO) => {
    const own = me !== null && comment.commenterId === me.commenterId && !comment.deleted;
    if (editingId === comment.id) {
      return (
        <Composer
          key={comment.id}
          placeholder="Edit comment"
          submitLabel="Save"
          needName={false}
          initialBody={comment.body}
          autoFocus
          onCancel={() => setEditingId(null)}
          onSubmit={async (body) => {
            await onEdit(comment.id, body);
            setEditingId(null);
          }}
        />
      );
    }
    return (
      <div class="comment" key={comment.id}>
        <div class="avatar" style={{ background: `hsl(${hueFor(comment.commenterId)} 65% 45%)` }}>
          {initials(comment.displayName)}
        </div>
        <div class="comment-main">
          <div class="comment-meta">
            <span class="comment-name">{comment.displayName}</span>
            <span class="comment-time">
              {timeAgo(comment.createdAt)}
              {comment.updatedAt && ' (edited)'}
            </span>
          </div>
          {comment.deleted ? (
            <div class="comment-body comment-body--deleted">This comment was deleted</div>
          ) : (
            <div class="comment-body">{comment.body}</div>
          )}
          {own && (
            <div class="comment-actions">
              <button class="comment-action" onClick={() => setEditingId(comment.id)}>
                Edit
              </button>
              <button class="comment-action" onClick={() => void onDelete(comment.id)}>
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div class="panel" style={{ left: `${left}px`, top: `${top}px` }}>
      <div class="panel-header">
        <span class="panel-title">Comments</span>
        <button class="text-btn" onClick={() => void onToggleResolved()}>
          {resolved ? 'Reopen' : 'Resolve'}
        </button>
        <button class="close-btn" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      <div class="comments">
        {row(root)}
        {replies.map(row)}
      </div>
      <Composer
        placeholder="Reply…"
        submitLabel="Reply"
        needName={me === null}
        onSubmit={onReply}
        footer
      />
    </div>
  );
}
