import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** For a link that looks like a button. */
export const buttonClassName = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:bg-primary-strong',
        secondary: 'border border-control bg-surface text-ink hover:bg-canvas',
        danger: 'bg-danger text-white hover:bg-danger-strong',
        ghost: 'text-ink hover:bg-canvas',
      },
      size: {
        default: '',
        icon: 'w-11 px-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonClassName>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonClassName({ variant, size }), className)} {...props} />
  );
}
