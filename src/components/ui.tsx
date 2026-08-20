import Link from 'next/link';
import type { ReactNode } from 'react';

type Tone = 'good' | 'warn' | 'bad' | 'neutral' | 'gold';

/** Tone names are kept semantic; the palette maps them to report colours. */
const TONE_COLOUR: Record<Tone, string> = {
  good: 'var(--color-pos)',
  warn: 'var(--color-caution)',
  bad: 'var(--color-neg)',
  gold: 'var(--color-accent)',
  neutral: 'var(--color-ink-faint)',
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
    <span className="tag" title={title} style={{ color: TONE_COLOUR[tone] }}>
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
  index,
  title,
  subtitle,
  action,
}: {
  index?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-rule)] px-5 py-4">
      <div className="flex gap-3">
        {index ? (
          <span className="numeric mt-[3px] text-[11px] font-semibold text-[var(--color-accent)]">
            {index}
          </span>
        ) : null}
        <div>
          <h2 className="display text-[19px] leading-tight">{title}</h2>
          {subtitle ? (
            <p className="mt-1.5 max-w-2xl text-[13px] leading-[1.6] text-[var(--color-ink-soft)]">
              {subtitle}
            </p>
          ) : null}
        </div>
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
  const colour = tone === 'neutral' ? 'var(--color-ink)' : TONE_COLOUR[tone];
  return (
    <div className="px-5 py-4">
      <div className="eyebrow">{label}</div>
      <div className="display numeric mt-1 text-[25px] leading-none" style={{ color: colour }}>
        {value}
      </div>
      {hint ? (
        <div className="mt-1.5 text-[12px] text-[var(--color-ink-soft)]">{hint}</div>
      ) : null}
    </div>
  );
}

/** Typographic empty state: a rule and a note, as a printed report would set it. */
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
    <div className="px-5 py-10">
      <div className="mx-auto max-w-md border-l-2 border-[var(--color-rule-strong)] pl-4">
        <p className="display text-[16px]">{title}</p>
        <p className="mt-1.5 text-[13px] leading-[1.6] text-[var(--color-ink-soft)]">{body}</p>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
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
    <div className="px-5 py-10">
      <div className="mx-auto max-w-lg border-l-2 border-[var(--color-neg)] pl-4">
        <p className="eyebrow" style={{ color: 'var(--color-neg)' }}>
          Error
        </p>
        <p className="display mt-1 text-[17px]">{title}</p>
        <p className="mt-1.5 text-[13px] leading-[1.6] text-[var(--color-ink-soft)]">{body}</p>
        {hint ? (
          <p className="mt-2 text-[12px] leading-[1.6] text-[var(--color-ink-faint)]">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="block px-5 py-3.5 transition-colors hover:bg-[rgba(23,20,15,0.03)]"
    >
      {children}
    </Link>
  );
}

/** Flat measure bar. Square ends, one weight of colour, no gradient. */
export function Bar({ value, tone = 'gold' }: { value: number; tone?: Tone }) {
  return (
    <div className="h-[5px] w-full bg-[var(--color-wash)]">
      <div
        className="h-full transition-[width] duration-500"
        style={{
          width: `${Math.max(2, Math.min(100, value))}%`,
          background: TONE_COLOUR[tone],
        }}
      />
    </div>
  );
}
