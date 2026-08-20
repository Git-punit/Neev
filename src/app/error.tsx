'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center gap-4 px-6 py-24 text-center">
      <h1 className="text-[22px] font-semibold tracking-tight">This page could not be rendered</h1>
      <p className="max-w-md text-[14px] leading-relaxed text-[var(--color-muted)]">
        Something failed outside the database layer. The details are in the server logs
        {error.digest ? ` (digest ${error.digest})` : ''}.
      </p>
      <button
        onClick={reset}
        className="rounded-lg border border-[var(--color-ink-500)] px-4 py-2.5 text-[13px] font-medium transition-colors hover:bg-[rgba(255,255,255,0.04)]"
      >
        Try again
      </button>
    </div>
  );
}
