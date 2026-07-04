// The widget's entire stylesheet, injected into the shadow root. Class names
// only need to be unique within the shadow boundary. The widget keeps its own
// light palette regardless of the host page (like Vercel preview comments).
export const WIDGET_STYLES = /* css */ `
:host {
  all: initial;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
.root {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  font-size: 14px;
  line-height: 1.45;
  color: #1c1c21;
  -webkit-font-smoothing: antialiased;
}
button {
  font: inherit;
  color: inherit;
  background: none;
  border: none;
  cursor: pointer;
}

/* Comment-mode click catcher: sits above the page and the pins. */
.overlay {
  position: fixed;
  inset: 0;
  cursor: crosshair;
  z-index: 30;
}

/* Pin layer: zero-size origin at the document's top-left; pins carry document
   coordinates and re-enable pointer events on themselves. */
.pins {
  position: absolute;
  top: 0;
  left: 0;
}
.pin {
  position: absolute;
  transform: translate(-50%, -100%);
  width: 32px;
  height: 32px;
  border-radius: 16px 16px 16px 4px;
  border: 2px solid #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  z-index: 20;
}
.pin--approx {
  border-style: dashed;
  opacity: 0.85;
}
.pin--resolved {
  opacity: 0.45;
}
.pin--active {
  outline: 2px solid #3b82f6;
  outline-offset: 1px;
}
@keyframes pin-in {
  from {
    opacity: 0;
    transform: translate(-50%, -100%) scale(0.5);
  }
}
.pin {
  animation: pin-in 0.15s ease-out;
}
.pin-count {
  position: absolute;
  top: -6px;
  right: -8px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #18181b;
  border: 1px solid #fff;
  color: #fff;
  font-size: 10px;
  line-height: 14px;
  text-align: center;
}

/* Thread / draft panel. */
.panel {
  position: absolute;
  width: 320px;
  background: #fff;
  border: 1px solid #e4e4e7;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
  pointer-events: auto;
  z-index: 40;
}
.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid #f0f0f2;
}
.panel-title {
  font-weight: 600;
  font-size: 13px;
  flex: 1;
}
.text-btn {
  font-size: 12px;
  color: #52525b;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid #e4e4e7;
}
.text-btn:hover {
  background: #f4f4f5;
}
.close-btn {
  color: #8b8b93;
  font-size: 14px;
  padding: 2px 6px;
  border-radius: 6px;
}
.close-btn:hover {
  background: #f4f4f5;
}
.comments {
  max-height: 320px;
  overflow-y: auto;
  padding: 6px 0;
}
.comment {
  display: flex;
  gap: 8px;
  padding: 7px 12px;
}
.avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.avatar--sm {
  width: 20px;
  height: 20px;
  font-size: 10px;
}
.comment-main {
  flex: 1;
  min-width: 0;
}
.comment-meta {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.comment-name {
  font-weight: 600;
  font-size: 13px;
}
.comment-time {
  color: #8b8b93;
  font-size: 11px;
}
.comment-body {
  font-size: 13px;
  margin-top: 1px;
  white-space: pre-wrap;
  word-break: break-word;
}
.comment-body--deleted {
  color: #8b8b93;
  font-style: italic;
}
.comment-actions {
  display: flex;
  gap: 10px;
  margin-top: 3px;
}
.comment-action {
  font-size: 11px;
  color: #8b8b93;
}
.comment-action:hover {
  color: #1c1c21;
  text-decoration: underline;
}

/* Composer (new thread, reply, edit, rename). */
.composer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
}
.composer--footer {
  border-top: 1px solid #f0f0f2;
}
.input,
.textarea {
  width: 100%;
  border: 1px solid #d9d9de;
  border-radius: 8px;
  padding: 7px 9px;
  font: inherit;
  font-size: 13px;
  background: #fff;
  color: inherit;
}
.input:focus,
.textarea:focus {
  outline: 2px solid #3b82f6;
  outline-offset: -1px;
}
.textarea {
  resize: vertical;
  min-height: 60px;
}
.composer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.btn {
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 13px;
  border: 1px solid transparent;
}
.btn--primary {
  background: #18181b;
  color: #fff;
}
.btn--primary:hover {
  background: #2d2d31;
}
.btn--primary:disabled {
  opacity: 0.5;
  cursor: default;
}
.btn--ghost {
  color: #52525b;
  border-color: #d9d9de;
}
.btn--ghost:hover {
  background: #f4f4f5;
}
.error {
  color: #dc2626;
  font-size: 12px;
}

/* Floating action cluster, bottom right. */
.fab-cluster {
  position: fixed;
  right: 20px;
  bottom: 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: auto;
  z-index: 50;
}
.fab {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: #18181b;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
}
.fab:hover {
  background: #2d2d31;
}
.fab--active {
  background: #3b82f6;
}
.fab--active:hover {
  background: #2f6fe0;
}
.fab-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #dc2626;
  border: 2px solid #fff;
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  text-align: center;
}
.menu-toggle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #fff;
  border: 1px solid #e4e4e7;
  color: #52525b;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
}
.menu-toggle:hover {
  background: #f4f4f5;
}
.menu {
  position: absolute;
  right: 0;
  bottom: 96px;
  width: 230px;
  background: #fff;
  border: 1px solid #e4e4e7;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
  padding: 6px;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px;
  border-radius: 8px;
  font-size: 13px;
  text-align: left;
}
.menu-item:hover {
  background: #f4f4f5;
}
.menu-form {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.menu-label {
  font-size: 11px;
  color: #8b8b93;
  padding: 4px 8px 0;
}

@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
@keyframes fade-in {
  from {
    opacity: 0;
  }
}
@keyframes slide-in {
  from {
    opacity: 0;
    transform: translateX(16px);
  }
}
.panel,
.menu {
  animation: rise-in 0.15s ease-out;
}

/* Side panel: the per-page thread inbox. */
.side-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 340px;
  max-width: 90vw;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-left: 1px solid #e4e4e7;
  box-shadow: -12px 0 32px rgba(0, 0, 0, 0.12);
  pointer-events: auto;
  z-index: 60;
  animation: slide-in 0.2s ease-out;
}
.side-panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px 10px;
}
.side-panel-header .panel-title {
  font-size: 14px;
}
.tabs {
  display: flex;
  gap: 2px;
  padding: 0 12px;
  border-bottom: 1px solid #f0f0f2;
}
.tab {
  padding: 7px 10px;
  font-size: 12px;
  color: #8b8b93;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}
.tab:hover {
  color: #1c1c21;
}
.tab--active {
  color: #1c1c21;
  font-weight: 600;
  border-bottom-color: #18181b;
}
.thread-list {
  flex: 1;
  overflow-y: auto;
  padding: 10px 12px;
}
.thread-card {
  position: relative;
  border: 1px solid #ececf0;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 8px;
  cursor: pointer;
}
.thread-card:hover {
  border-color: #d4d4d8;
  background: #fafafa;
}
.thread-card--active {
  border-color: #3b82f6;
}
.card-resolve {
  margin-left: auto;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: #8b8b93;
  font-size: 12px;
  line-height: 1;
  flex-shrink: 0;
}
.card-resolve:hover {
  background: #f4f4f5;
  color: #1c1c21;
}
.card-body {
  font-size: 13px;
  margin-top: 6px;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.card-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 11px;
  color: #8b8b93;
}
.badge-resolved {
  color: #16a34a;
}
.empty {
  padding: 40px 16px;
  text-align: center;
  color: #8b8b93;
  font-size: 13px;
}

/* Onboarding hint above the FAB. */
.hint {
  position: fixed;
  right: 20px;
  bottom: 116px;
  width: 260px;
  background: #18181b;
  color: #e8e8ea;
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 13px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
  z-index: 55;
  animation: rise-in 0.25s ease-out 0.6s backwards;
}
.hint::after {
  content: '';
  position: absolute;
  right: 24px;
  bottom: -5px;
  width: 10px;
  height: 10px;
  background: #18181b;
  transform: rotate(45deg);
}
.hint-title {
  font-weight: 600;
  color: #fff;
  margin-bottom: 2px;
}
.hint kbd,
.mode-hint kbd {
  background: #3f3f46;
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 11px;
  font-family: inherit;
}
.hint-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}
.btn--hint-ghost {
  color: #a1a1aa;
  border-color: #3f3f46;
}
.btn--hint-ghost:hover {
  color: #fff;
}
.btn--hint-light {
  background: #fff;
  color: #18181b;
}

/* Comment-mode banner, top center. */
.mode-hint {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: #18181b;
  color: #fff;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  z-index: 65;
  pointer-events: none;
  animation: fade-in 0.2s ease-out;
}
`;
