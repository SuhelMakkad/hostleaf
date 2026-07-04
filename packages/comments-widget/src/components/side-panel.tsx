import { useState } from 'preact/hooks';
import type { CommentDTO } from '../types';
import { hueFor, initials, timeAgo } from '../util';
import type { PositionedThread } from './pin-layer';

const TABS = ['open', 'resolved', 'all'] as const;
type Tab = (typeof TABS)[number];

interface SidePanelProps {
  /** Every positioned thread on the page, regardless of pin visibility. */
  threads: PositionedThread[];
  activeRootId: string | null;
  onSelect: (rootId: string) => void;
  onToggleResolved: (root: CommentDTO) => void;
  onClose: () => void;
}

export function SidePanel({
  threads,
  activeRootId,
  onSelect,
  onToggleResolved,
  onClose,
}: SidePanelProps) {
  const [tab, setTab] = useState<Tab>('open');

  const matches = (t: PositionedThread): boolean =>
    tab === 'all' || (tab === 'open' ? t.root.resolvedAt === null : t.root.resolvedAt !== null);

  // Newest threads first; pins on the page stay in document order instead.
  const visible = threads
    .filter(matches)
    .sort((a, b) => (a.root.createdAt < b.root.createdAt ? 1 : -1));

  const countFor = (t: Tab): number =>
    t === 'all'
      ? threads.length
      : threads.filter((x) =>
          t === 'open' ? x.root.resolvedAt === null : x.root.resolvedAt !== null
        ).length;

  const emptyCopy: Record<Tab, string> = {
    open: 'No open comments on this page.',
    resolved: 'Nothing has been resolved yet.',
    all: 'No comments on this page yet — press C to leave the first one.',
  };

  return (
    <div class="side-panel" role="dialog" aria-label="Comments on this page">
      <div class="side-panel-header">
        <span class="panel-title">Comments on this page</span>
        <button class="close-btn" onClick={onClose} aria-label="Close list">
          ✕
        </button>
      </div>
      <div class="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            class={`tab${tab === t ? ' tab--active' : ''}`}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
          >
            {t[0]!.toUpperCase() + t.slice(1)} ({countFor(t)})
          </button>
        ))}
      </div>
      <div class="thread-list">
        {visible.length === 0 && <div class="empty">{emptyCopy[tab]}</div>}
        {visible.map(({ root, pin, count }) => (
          <div
            key={root.id}
            class={`thread-card${root.id === activeRootId ? ' thread-card--active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(root.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(root.id);
              }
            }}
          >
            <div class="comment-meta">
              <div
                class="avatar avatar--sm"
                style={{ background: `hsl(${hueFor(root.commenterId)} 65% 45%)` }}
              >
                {initials(root.displayName)}
              </div>
              <span class="comment-name">{root.displayName}</span>
              <span class="comment-time">{timeAgo(root.createdAt)}</span>
              <button
                class="card-resolve"
                title={root.resolvedAt ? 'Reopen' : 'Resolve'}
                aria-label={root.resolvedAt ? 'Reopen thread' : 'Resolve thread'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleResolved(root);
                }}
              >
                {root.resolvedAt ? '↺' : '✓'}
              </button>
            </div>
            {root.deleted ? (
              <div class="card-body comment-body--deleted">This comment was deleted</div>
            ) : (
              <div class="card-body">{root.body}</div>
            )}
            <div class="card-foot">
              {count > 1 && (
                <span>
                  {count - 1} {count - 1 === 1 ? 'reply' : 'replies'}
                </span>
              )}
              {root.resolvedAt !== null && <span class="badge-resolved">✓ resolved</span>}
              {pin.approximate && <span>approximate position</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
