import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** A grey block that holds the place of content while it loads. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-line', className)}
      {...props}
    />
  );
}
