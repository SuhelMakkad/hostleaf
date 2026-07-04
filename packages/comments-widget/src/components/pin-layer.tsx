import type { ResolvedPin } from '../anchor';
import type { CommentDTO } from '../types';
import { Pin } from './pin';

export interface PositionedThread {
  root: CommentDTO;
  pin: ResolvedPin;
  /** Root + replies. */
  count: number;
}

interface PinLayerProps {
  threads: PositionedThread[];
  activeRootId: string | null;
  onSelect: (rootId: string) => void;
}

export function PinLayer({ threads, activeRootId, onSelect }: PinLayerProps) {
  return (
    <div class="pins">
      {threads.map(({ root, pin, count }) => (
        <Pin
          key={root.id}
          x={pin.x}
          y={pin.y}
          name={root.displayName}
          commenterId={root.commenterId}
          count={count}
          approximate={pin.approximate}
          resolved={root.resolvedAt !== null}
          active={root.id === activeRootId}
          onClick={() => onSelect(root.id)}
        />
      ))}
    </div>
  );
}
