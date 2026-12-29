import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/cn';

export function TextLink({ className, ...props }: LinkProps) {
  return (
    <Link
      className={cn(
        'font-medium text-primary-strong underline underline-offset-4 hover:text-primary',
        className,
      )}
      {...props}
    />
  );
}
