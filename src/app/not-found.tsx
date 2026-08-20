import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-24 text-center">
      <p className="text-[13px] tracking-widest text-[var(--color-ink-faint)] uppercase">404</p>
      <h1 className="text-[24px] font-semibold tracking-tight">That page is not in the graph</h1>
      <p className="max-w-sm text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
        The builder, project or locality you asked for does not exist in the current dataset.
      </p>
      <Link
        href="/"
        className="border border-[var(--color-rule-strong)] px-4 py-2.5 text-[13px] font-medium transition-colors hover:bg-[rgba(23,20,15,0.04)]"
      >
        Back to the start
      </Link>
    </div>
  );
}
