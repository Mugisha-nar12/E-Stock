import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/cn';

interface TextLinkProps extends LinkProps {
  /** For the name of a row in a list, where a line under every name would be noise. */
  isRowName?: boolean;
}

export function TextLink({ className, isRowName = false, ...props }: TextLinkProps) {
  return (
    <Link
      className={cn(
        'font-medium text-primary-strong underline-offset-4 hover:text-primary',
        isRowName ? 'hover:underline' : 'underline',
        className,
      )}
      {...props}
    />
  );
}
