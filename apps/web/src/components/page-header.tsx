import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description: string;
  action?: ReactNode;
}

/** Sets the browser title as well as the page heading. */
export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <title>{`${title} · E-Stock`}</title>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
        <p className="mt-1 wrap-anywhere text-ink-muted print:hidden">{description}</p>
      </div>
      {action && <div className="shrink-0 *:w-full print:hidden">{action}</div>}
    </header>
  );
}
