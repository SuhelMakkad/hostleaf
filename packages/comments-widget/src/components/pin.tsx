import { hueFor, initials } from '../util';

interface PinProps {
  x: number;
  y: number;
  name: string;
  commenterId: string;
  /** Total comments in the thread; shown as a badge when > 1. */
  count: number;
  approximate: boolean;
  resolved: boolean;
  active: boolean;
  onClick?: () => void;
}

export function Pin({
  x,
  y,
  name,
  commenterId,
  count,
  approximate,
  resolved,
  active,
  onClick,
}: PinProps) {
  const classes = [
    'pin',
    approximate && 'pin--approx',
    resolved && 'pin--resolved',
    active && 'pin--active',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      class={classes}
      style={{ left: `${x}px`, top: `${y}px`, background: `hsl(${hueFor(commenterId)} 65% 45%)` }}
      title={approximate ? 'Approximate position — the anchored element is gone' : name}
      onClick={onClick}
    >
      {initials(name)}
      {count > 1 && <span class="pin-count">{count}</span>}
    </button>
  );
}
