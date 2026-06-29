'use client';

import { Button } from '@workspace/ui/components/button';
import {
  EmojiPicker,
  EmojiPickerContent,
  EmojiPickerSearch,
} from '@workspace/ui/components/emoji-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/components/popover';
import { Globe, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/utils/cn';

/**
 * A clickable project icon that opens a Notion-style emoji picker. Shows the
 * chosen emoji or, when none is set, the default Globe icon. Selecting an emoji
 * (or clearing it back to null) calls `onChange` and closes the popover.
 */
export function EmojiPickerButton({
  value,
  onChange,
  disabled,
  className,
  size = 'icon',
  'aria-label': ariaLabel = 'Choose an emoji',
}: {
  value: string | null;
  onChange: (emoji: string | null) => void;
  disabled?: boolean;
  className?: string;
  size?: 'icon-sm' | 'icon' | 'icon-lg';
  'aria-label'?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size={size}
            disabled={disabled}
            aria-label={ariaLabel}
            className={cn('text-lg', className)}
          >
            {value ? <span aria-hidden>{value}</span> : <Globe className="text-muted-foreground" />}
          </Button>
        }
      />
      <PopoverContent align="start" className="w-72 gap-0 p-0">
        <EmojiPicker
          onEmojiSelect={({ emoji }) => {
            onChange(emoji);
            setOpen(false);
          }}
        >
          <EmojiPickerSearch placeholder="Search emoji…" autoFocus />
          <EmojiPickerContent />
        </EmojiPicker>
        {value ? (
          <div className="border-t p-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              <X />
              Remove
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
