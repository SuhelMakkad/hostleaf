'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';

type RotatingTextProps = {
  items: readonly string[];
  /** Time each phrase stays visible, in ms. */
  interval?: number;
  className?: string;
};

/** Cycles through phrases, sliding the current one up and out as the next slides in. */
export const RotatingText = ({ items, interval = 10_000, className }: RotatingTextProps) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, interval);
    return () => clearInterval(id);
  }, [items.length, interval]);

  return (
    <span className={cn('relative block h-4 overflow-hidden', className)}>
      {items.map((item, i) => (
        <span
          key={item}
          aria-hidden={i !== index}
          className={cn(
            'absolute inset-x-0 top-0 transition-all duration-500 ease-out',
            i === index ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
          )}
        >
          {item}
        </span>
      ))}
    </span>
  );
};
