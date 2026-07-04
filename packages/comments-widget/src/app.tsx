import { useEffect, useState } from 'preact/hooks';
import { captureAnchorAt, resolveAnchor, type ResolvedPin } from './anchor';
import type { CommentsApi } from './api/types';
import { Composer } from './components/composer';
import { Fab } from './components/fab';
import { HintPopover } from './components/hint-popover';
import { PinLayer, type PositionedThread } from './components/pin-layer';
import { SidePanel } from './components/side-panel';
import { ThreadPanel } from './components/thread-panel';
import type { CommentAnchor, CommentDTO, CommenterDTO } from './types';
import { HINT_DISMISSED_KEY, readFlag, writeFlag } from './util';

const PANEL_WIDTH = 320;

type Active = { kind: 'thread'; rootId: string } | { kind: 'draft'; anchor: CommentAnchor };

interface AppProps {
  api: CommentsApi;
  /** The widget's host element — excluded from click-target capture and used
   * to detect inside/outside clicks across the shadow boundary. */
  host: HTMLElement;
}

export function App({ api, host }: AppProps) {
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [me, setMe] = useState<CommenterDTO | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'broken'>('loading');
  const [commenting, setCommenting] = useState(false);
  const [active, setActive] = useState<Active | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [showResolved, setShowResolved] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(() => readFlag(HINT_DISMISSED_KEY));
  // Bumped on resize/DOM mutation so pins recompute their positions.
  const [, setLayoutTick] = useState(0);

  const pagePath = location.pathname;

  const refresh = async () => {
    setComments(await api.listComments(pagePath));
    setMe(await api.getCommenter());
  };

  useEffect(() => {
    refresh()
      .then(() => setStatus('ready'))
      .catch((err) => {
        // A broken/unreachable backend must never break the hosted page.
        console.warn('[hostleaf-comments] failed to load, widget disabled', err);
        setStatus('broken');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Anchors resolve against live layout; recompute after resizes and DOM
  // changes. The host lives on <html>, so observing <body> never sees our own
  // renders.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setLayoutTick((t) => t + 1), 150);
    };
    window.addEventListener('resize', bump);
    const observer = new MutationObserver(bump);
    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });
    }
    return () => {
      window.removeEventListener('resize', bump);
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);

  const dismissHint = () => {
    if (!hintDismissed) {
      setHintDismissed(true);
      writeFlag(HINT_DISMISSED_KEY);
    }
  };

  const toggleCommenting = () => {
    dismissHint();
    setActive(null);
    setCommenting((on) => !on);
  };

  const toggleList = () => {
    dismissHint();
    setCommenting(false);
    setListOpen((open) => !open);
  };

  // Keyboard: Escape closes the innermost layer; C toggles comment mode
  // (guarded so typing into the page's own inputs never triggers it).
  useEffect(() => {
    const isEditable = (target: unknown): boolean =>
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (commenting || active) {
          setCommenting(false);
          setActive(null);
        } else if (listOpen) {
          setListOpen(false);
        }
        return;
      }
      if (
        (e.key === 'c' || e.key === 'C') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditable(e.composedPath()[0])
      ) {
        toggleCommenting();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commenting, active, listOpen, hintDismissed]);

  // Clicking the page outside the widget closes the open panel (a draft too).
  useEffect(() => {
    if (!active) return;
    const onPointerDown = (e: Event) => {
      if (!e.composedPath().includes(host)) setActive(null);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [active, host]);

  if (status !== 'ready') return null;

  const roots = comments.filter((c) => c.parentId === null);
  const repliesFor = (rootId: string) => comments.filter((c) => c.parentId === rootId);
  const openCount = roots.filter((r) => r.resolvedAt === null).length;
  const activeRootId = active?.kind === 'thread' ? active.rootId : null;

  // Every thread with a position (the side panel lists all of them)…
  const positioned: PositionedThread[] = roots
    .filter((r) => r.anchor !== null)
    .map((root) => ({
      root,
      pin: resolveAnchor(root.anchor!),
      count: 1 + repliesFor(root.id).length,
    }));
  // …but resolved pins stay off the page unless toggled on — except the active
  // thread, so opening a resolved thread from the list always shows its pin.
  const visibleThreads = positioned.filter(
    (t) => showResolved || t.root.resolvedAt === null || t.root.id === activeRootId
  );

  const activeThread = activeRootId
    ? positioned.find((t) => t.root.id === activeRootId)
    : undefined;
  const draftPin: ResolvedPin | null =
    active?.kind === 'draft' ? resolveAnchor(active.anchor) : null;

  const panelPos = (pin: ResolvedPin) => {
    const viewportX = pin.x - window.scrollX;
    let left = pin.x + 18;
    if (viewportX + 18 + PANEL_WIDTH > window.innerWidth - 8) {
      left = Math.max(pin.x - 18 - PANEL_WIDTH, window.scrollX + 8);
    }
    return { left, top: pin.y + 10 };
  };

  const placePin = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCommenting(false);
    const anchor = captureAnchorAt(e.clientX, e.clientY, host);
    if (anchor) setActive({ kind: 'draft', anchor });
  };

  const openThread = (rootId: string) => {
    setCommenting(false);
    // Re-clicking the active pin closes its thread.
    setActive(rootId === activeRootId ? null : { kind: 'thread', rootId });
  };

  const openThreadFromList = (rootId: string) => {
    const thread = positioned.find((t) => t.root.id === rootId);
    if (!thread) return;
    setActive({ kind: 'thread', rootId });
    window.scrollTo({
      top: Math.max(thread.pin.y - window.innerHeight * 0.35, 0),
      behavior: 'smooth',
    });
  };

  const submitDraft = async (body: string, displayName?: string) => {
    if (active?.kind !== 'draft') return;
    const created = await api.createComment({
      path: pagePath,
      anchor: active.anchor,
      body,
      displayName,
    });
    await refresh();
    setActive({ kind: 'thread', rootId: created.id });
  };

  const submitReply = async (rootId: string, body: string, displayName?: string) => {
    await api.createReply(rootId, { body, displayName });
    await refresh();
  };

  const editComment = async (id: string, body: string) => {
    await api.updateComment(id, body);
    await refresh();
  };

  const deleteComment = async (id: string) => {
    if (!confirm('Delete this comment?')) return;
    const result = await api.deleteComment(id);
    const closingActive = result === 'deleted' && activeRootId === id;
    await refresh();
    if (closingActive) setActive(null);
  };

  const toggleResolved = async (root: CommentDTO) => {
    const resolving = root.resolvedAt === null;
    await api.setResolved(root.id, resolving);
    await refresh();
    if (resolving && !showResolved && root.id === activeRootId) setActive(null);
  };

  const rename = async (name: string) => {
    setMe(await api.setCommenter(name));
  };

  return (
    <div class="root">
      <PinLayer threads={visibleThreads} activeRootId={activeRootId} onSelect={openThread} />
      {draftPin && active?.kind === 'draft' && (
        <div class="pins">
          <button
            class="pin"
            style={{ left: `${draftPin.x}px`, top: `${draftPin.y}px`, background: '#3b82f6' }}
          >
            +
          </button>
          <div class="panel" style={panelPos(draftPin)}>
            <div class="panel-header">
              <span class="panel-title">New comment</span>
              <button class="close-btn" onClick={() => setActive(null)} aria-label="Close">
                ✕
              </button>
            </div>
            <Composer
              placeholder="Leave a comment…"
              submitLabel="Comment"
              needName={me === null}
              autoFocus
              onSubmit={submitDraft}
            />
          </div>
        </div>
      )}
      {activeThread && (
        <ThreadPanel
          root={activeThread.root}
          replies={repliesFor(activeThread.root.id)}
          me={me}
          {...panelPos(activeThread.pin)}
          onReply={(body, name) => submitReply(activeThread.root.id, body, name)}
          onEdit={editComment}
          onDelete={deleteComment}
          onToggleResolved={() => toggleResolved(activeThread.root)}
          onClose={() => setActive(null)}
        />
      )}
      {listOpen && (
        <SidePanel
          threads={positioned}
          activeRootId={activeRootId}
          onSelect={openThreadFromList}
          onToggleResolved={(root) => void toggleResolved(root)}
          onClose={() => setListOpen(false)}
        />
      )}
      {commenting && <div class="overlay" onClick={placePin} />}
      {commenting && (
        <div class="mode-hint">
          Click anywhere to place a comment — <kbd>Esc</kbd> to cancel
        </div>
      )}
      {!hintDismissed && !commenting && !listOpen && !active && (
        <HintPopover onTry={toggleCommenting} onDismiss={dismissHint} />
      )}
      <Fab
        commenting={commenting}
        openCount={openCount}
        showResolved={showResolved}
        me={me}
        onToggleCommenting={toggleCommenting}
        onToggleList={toggleList}
        onToggleResolved={() => setShowResolved((on) => !on)}
        onRename={rename}
      />
    </div>
  );
}
