import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

interface ErrorNoticeProps {
  title: string;
  message: string;
  action?: ReactNode;
}

export function ErrorNotice({ title, message, action }: ErrorNoticeProps) {
  return (
    <div role="alert" className="flex gap-3 rounded-lg bg-danger-soft p-4">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
      <div className="space-y-3">
        <div>
          <p className="font-semibold text-danger">{title}</p>
          <p className="text-ink">{message}</p>
        </div>
        {action}
      </div>
    </div>
  );
}
