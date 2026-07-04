import { useState } from 'preact/hooks';

interface ComposerProps {
  placeholder: string;
  submitLabel: string;
  /** Show the display-name field (no identity yet). */
  needName: boolean;
  /** Rejections (empty body, name required, …) surface as the inline error. */
  onSubmit: (body: string, displayName?: string) => Promise<void>;
  onCancel?: () => void;
  initialBody?: string;
  autoFocus?: boolean;
  footer?: boolean;
}

export function Composer({
  placeholder,
  submitLabel,
  needName,
  onSubmit,
  onCancel,
  initialBody,
  autoFocus,
  footer,
}: ComposerProps) {
  const [body, setBody] = useState(initialBody ?? '');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy || !body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(body, needName ? name : undefined);
      setBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class={`composer${footer ? ' composer--footer' : ''}`}>
      {needName && (
        <input
          class="input"
          type="text"
          placeholder="Your name"
          maxLength={60}
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
      )}
      <textarea
        class="textarea"
        placeholder={placeholder}
        maxLength={4000}
        value={body}
        autoFocus={autoFocus}
        onInput={(e) => setBody(e.currentTarget.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            void submit();
          }
        }}
      />
      {error && <div class="error">{error}</div>}
      <div class="composer-actions">
        {onCancel && (
          <button class="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button
          class="btn btn--primary"
          disabled={busy || !body.trim()}
          onClick={() => void submit()}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
