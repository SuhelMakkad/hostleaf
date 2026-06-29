import type { useRender } from '@base-ui/react/use-render';
import { Badge } from '@workspace/ui/components/badge';
import { isLabelColor, LABEL_COLOR_CLASSES } from '@/constants/label';
import { cn } from '@/utils/cn';

/**
 * A colored chip for a single label. The `color` token is mapped to Tailwind
 * classes that override the Badge's default variant via tailwind-merge; an
 * unknown token falls back to the neutral `slate` tint. Pass `render` to change
 * the underlying element (e.g. a button to make the chip interactive).
 */
export function LabelBadge({
  label,
  className,
  render,
}: {
  label: { name: string; color: string };
  className?: string;
  render?: useRender.ComponentProps<'span'>['render'];
}) {
  const color = isLabelColor(label.color) ? label.color : 'slate';
  return (
    <Badge
      className={cn('border-transparent capitalize', LABEL_COLOR_CLASSES[color].badge, className)}
      render={render}
    >
      {label.name}
    </Badge>
  );
}
