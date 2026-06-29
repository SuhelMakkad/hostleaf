'use client';

import * as React from 'react';
import { EmojiPicker as EmojiPickerPrimitive } from 'frimousse';
import { Loader2, SearchIcon } from 'lucide-react';
import { cn } from '@workspace/ui/lib/utils';

/**
 * Thin, shadcn-style wrapper around `frimousse` styled with this app's tokens.
 * Compose as: <EmojiPicker onEmojiSelect={...}><EmojiPickerSearch />
 * <EmojiPickerContent /></EmojiPicker>. `onEmojiSelect` receives `{ emoji }`.
 */
function EmojiPicker({
  className,
  ...props
}: React.ComponentProps<typeof EmojiPickerPrimitive.Root>) {
  return (
    <EmojiPickerPrimitive.Root
      data-slot="emoji-picker"
      className={cn('isolate flex h-80 w-full flex-col overflow-hidden', className)}
      {...props}
    />
  );
}

function EmojiPickerSearch({
  className,
  ...props
}: React.ComponentProps<typeof EmojiPickerPrimitive.Search>) {
  return (
    <div className="flex items-center gap-2 border-b px-2.5 py-2">
      <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
      <EmojiPickerPrimitive.Search
        data-slot="emoji-picker-search"
        className={cn(
          'flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground',
          className
        )}
        {...props}
      />
    </div>
  );
}

function EmojiPickerContent({
  className,
  ...props
}: React.ComponentProps<typeof EmojiPickerPrimitive.Viewport>) {
  return (
    <EmojiPickerPrimitive.Viewport
      data-slot="emoji-picker-content"
      className={cn('relative flex-1 outline-hidden', className)}
      {...props}
    >
      <EmojiPickerPrimitive.Loading className="absolute inset-0 flex items-center justify-center text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
      </EmojiPickerPrimitive.Loading>
      <EmojiPickerPrimitive.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
        No emoji found.
      </EmojiPickerPrimitive.Empty>
      <EmojiPickerPrimitive.List
        className="pb-1.5 select-none"
        components={{
          CategoryHeader: ({ category, ...rest }) => (
            <div
              className="bg-popover px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground"
              {...rest}
            >
              {category.label}
            </div>
          ),
          Row: ({ children, ...rest }) => (
            <div className="scroll-my-1 px-1.5" {...rest}>
              {children}
            </div>
          ),
          Emoji: ({ emoji, ...rest }) => (
            <button
              type="button"
              className="flex size-8 items-center justify-center rounded-md text-lg data-[active]:bg-muted"
              {...rest}
            >
              {emoji.emoji}
            </button>
          ),
        }}
      />
    </EmojiPickerPrimitive.Viewport>
  );
}

export { EmojiPicker, EmojiPickerSearch, EmojiPickerContent };
