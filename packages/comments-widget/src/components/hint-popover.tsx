interface HintPopoverProps {
  onTry: () => void;
  onDismiss: () => void;
}

/**
 * One-time onboarding callout above the FAB. Shown until dismissed — the flag
 * persists in localStorage, and actually using the widget (comment mode, list
 * panel) dismisses it too.
 */
export function HintPopover({ onTry, onDismiss }: HintPopoverProps) {
  return (
    <div class="hint" role="status">
      <div class="hint-title">Comment on this page</div>
      <div>
        Drop a pin anywhere to leave feedback — click the bubble below or press <kbd>C</kbd>.
      </div>
      <div class="hint-actions">
        <button class="btn btn--hint-ghost" onClick={onDismiss}>
          Got it
        </button>
        <button class="btn btn--hint-light" onClick={onTry}>
          Try it
        </button>
      </div>
    </div>
  );
}
