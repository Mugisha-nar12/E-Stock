import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium whitespace-nowrap [&_svg]:size-4',
  {
    variants: {
      tone: {
        primary: 'bg-primary-soft text-primary-strong',
        success: 'bg-success-soft text-success',
        neutral: 'bg-canvas text-ink-muted',
        warning: 'bg-warning-soft text-warning',
        danger: 'bg-danger-soft text-danger',
      },
    },
  },
);

type BadgeProps = ComponentProps<'span'> & Required<VariantProps<typeof badgeVariants>>;

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
