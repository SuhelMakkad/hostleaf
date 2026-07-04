import { useState } from 'preact/hooks';
import type { CommenterDTO } from '../types';

interface FabProps {
  commenting: boolean;
  openCount: number;
  showResolved: boolean;
  me: CommenterDTO | null;
  onToggleCommenting: () => void;
  onToggleList: () => void;
  onToggleResolved: () => void;
  onRename: (name: string) => Promise<void>;
}

export function Fab({
  commenting,
  openCount,
  showResolved,
  me,
  onToggleCommenting,
  onToggleList,
  onToggleResolved,
  onRename,
}: FabProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');

  const submitRename = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await onRename(trimmed);
    setRenaming(false);
    setMenuOpen(false);
  };

  return (
    <div class="fab-cluster">
      {menuOpen && (
        <div class="menu">
          {me && <div class="menu-label">Commenting as {me.displayName}</div>}
          <button
            class="menu-item"
            onClick={() => {
              onToggleResolved();
              setMenuOpen(false);
            }}
          >
            {showResolved ? 'Hide resolved comments' : 'Show resolved comments'}
          </button>
          {renaming ? (
            <div class="menu-form">
              <input
                class="input"
                type="text"
                placeholder="Your name"
                maxLength={60}
                value={name}
                autoFocus
                onInput={(e) => setName(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submitRename();
                }}
              />
              <div class="composer-actions">
                <button class="btn btn--ghost" onClick={() => setRenaming(false)}>
                  Cancel
                </button>
                <button class="btn btn--primary" onClick={() => void submitRename()}>
                  Save
                </button>
              </div>
            </div>
          ) : (
            <button
              class="menu-item"
              onClick={() => {
                setName(me?.displayName ?? '');
                setRenaming(true);
              }}
            >
              {me ? 'Change name' : 'Set name'}
            </button>
          )}
        </div>
      )}
      <button
        class="menu-toggle"
        aria-label="Comment options"
        onClick={() => setMenuOpen((open) => !open)}
      >
        ⋯
      </button>
      <button
        class="menu-toggle"
        aria-label="List all comments on this page"
        title="All comments on this page"
        onClick={() => {
          setMenuOpen(false);
          onToggleList();
        }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9 6h12M9 12h12M9 18h12"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
          <circle cx="4" cy="6" r="1.6" fill="currentColor" />
          <circle cx="4" cy="12" r="1.6" fill="currentColor" />
          <circle cx="4" cy="18" r="1.6" fill="currentColor" />
        </svg>
      </button>
      <button
        class={`fab${commenting ? ' fab--active' : ''}`}
        aria-label={commenting ? 'Exit comment mode' : 'Add a comment'}
        title={commenting ? 'Click the page to place a pin (Esc to cancel)' : 'Add a comment'}
        onClick={onToggleCommenting}
      >
        {commenting ? (
          '✕'
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5 8.38 8.38 0 0 1 8.5 8.5Z"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        )}
        {!commenting && openCount > 0 && <span class="fab-badge">{openCount}</span>}
      </button>
    </div>
  );
}
