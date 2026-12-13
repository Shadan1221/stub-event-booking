import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

export function EditorialSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#D3CBB9] border-y border-[#D3CBB9]" aria-busy="true">
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className="grid grid-cols-1 gap-4 py-6 md:grid-cols-[120px_1fr_180px]">
          <div className="h-14 w-24 animate-pulse bg-[#EFE9DC]" />
          <div className="space-y-2.5">
            <div className="h-4 w-28 animate-pulse bg-[#EFE9DC]" />
            <div className="h-6 w-2/3 animate-pulse bg-[#EFE9DC]" />
            <div className="h-4 w-48 animate-pulse bg-[#EFE9DC]" />
          </div>
          <div className="h-10 w-36 animate-pulse bg-[#EFE9DC]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="border border-dashed border-[#171614]/30 bg-[#FAF7F0] p-8 text-center sm:p-12">
      <p className="font-mono text-xs tracking-[0.2em] text-[#D9381E] uppercase">{eyebrow}</p>
      <h2 className="mt-2 font-display text-2xl font-bold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#57524A]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 border border-[#D9381E] bg-[#FAF7F0] p-6 sm:flex-row sm:items-center"
    >
      <div>
        <p className="font-mono text-xs font-semibold tracking-widest text-[#D9381E] uppercase">
          Box Office Error
        </p>
        <p className="mt-1 text-sm text-[#171614]">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 border border-[#171614] bg-[#171614] px-4 py-2 text-xs font-semibold tracking-wider text-[#F6F2E9] uppercase hover:bg-[#D9381E] hover:border-[#D9381E]"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Retry
      </button>
    </div>
  );
}
