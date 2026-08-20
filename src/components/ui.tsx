import Link from 'next/link';
import type { ReactNode } from 'react';

type Tone = 'good' | 'warn' | 'bad' | 'neutral' | 'gold';

const TONE_CLASS: Record<Tone, string> = {
  good: 'text-[var(--color-good)] bg-[rgba(70,184,113,0.10)] border-[rgba(70,184,113,0.28)]',
  warn: 'text-[var(--color-warn)] bg-[rgba(217,161,58,0.10)] border-[rgba(217,161,58,0.28)]',
  bad: 'text-[var(--color-bad)] bg-[rgba(229,96,79,0.10)] border-[rgba(229,96,79,0.30)]',
  gold: 'text-[var(--color-gold)] bg-[rgba(224,180,76,0.10)] border-[rgba(224,180,76,0.28)]',
  neutral: 'text-[var(--color-muted)] bg-[rgba(143,161,178,0.08)] border-[var(--color-ink-500)]',
};

export function Badge({
  children,
  tone = 'neutral',
  title,
}: {
  children: ReactNode;
  tone?: Tone;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`panel ${className}`}>{children}</section>;
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-5 pb-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {subtitle ? (
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[var(--color-muted)]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  const colour =
    tone === 'good'
      ? 'text-[var(--color-good)]'
      : tone === 'bad'
        ? 'text-[var(--color-bad)]'
        : tone === 'warn'
          ? 'text-[var(--color-warn)]'
          : tone === 'gold'
            ? 'text-[var(--color-gold)]'
            : 'text-[var(--color-slate-fg)]';
  return (
    <div className="px-5 py-4">
      <div className="text-[11px] font-medium tracking-widest text-[var(--color-faint)] uppercase">
        {label}
      </div>
      <div className={`numeric mt-1.5 text-[22px] font-semibold ${colour}`}>{value}</div>
      {hint ? <div className="mt-1 text-[12px] text-[var(--color-muted)]">{hint}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="9" stroke="var(--color-ink-500)" strokeWidth="1.5" />
        <path d="M8.5 13.5h7" stroke="var(--color-faint)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div>
        <p className="text-[14px] font-medium">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-[var(--color-muted)]">
          {body}
        </p>
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  body,
  hint,
}: {
  title: string;
  body: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M12 4.5 21 19.5H3L12 4.5Z"
          stroke="var(--color-bad)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M12 10v4" stroke="var(--color-bad)" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="12" cy="16.6" r="0.9" fill="var(--color-bad)" />
      </svg>
      <div>
        <p className="text-[14px] font-medium">{title}</p>
        <p className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-[var(--color-muted)]">
          {body}
        </p>
        {hint ? (
          <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-[var(--color-faint)]">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function RowLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="block px-5 py-3.5 transition-colors hover:bg-[rgba(255,255,255,0.025)]"
    >
      {children}
    </Link>
  );
}

export function Bar({ value, tone = 'gold' }: { value: number; tone?: Tone }) {
  const colour =
    tone === 'bad'
      ? 'var(--color-bad)'
      : tone === 'good'
        ? 'var(--color-good)'
        : tone === 'warn'
          ? 'var(--color-warn)'
          : 'var(--color-gold)';
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-ink-600)]">
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.max(2, Math.min(100, value))}%`, background: colour }}
      />
    </div>
  );
}
