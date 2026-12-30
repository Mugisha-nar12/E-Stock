import { ArrowLeft } from 'lucide-react';
import { Link, type LinkProps } from 'react-router';

/** Leads from a page to the list it belongs to. Sits above the page heading. */
export function BackLink({ children, ...props }: LinkProps) {
  return (
    <Link
      className="-mt-2 mb-0 flex min-h-11 w-fit items-center gap-1.5 rounded-lg text-sm font-medium text-primary-strong hover:underline hover:underline-offset-4 print:hidden pointer-fine:mb-1 pointer-fine:min-h-8"
      {...props}
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}
