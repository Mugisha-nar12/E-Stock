import { cn } from '@/lib/cn';

export function Brand({ labelClassName }: { labelClassName?: string }) {
  return (
    <span className="flex items-center gap-2 text-lg font-semibold">
      <img src="/icon.svg" alt="" className="size-8" />
      <span className={cn(labelClassName)}>E-Stock</span>
    </span>
  );
}
