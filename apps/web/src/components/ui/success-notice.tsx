import { CircleCheck } from 'lucide-react';

export function SuccessNotice({ message }: { message: string }) {
  return (
    <p role="status" className="flex gap-3 rounded-lg bg-success-soft p-4">
      <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" />
      {message}
    </p>
  );
}
