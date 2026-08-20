import Link from 'next/link';
import { SearchBox } from './SearchBox';

const LINKS = [
  { href: '/builders', label: 'Builders' },
  { href: '/localities', label: 'Localities' },
  { href: '/estimator', label: 'Estimator' },
  { href: '/network', label: 'Network' },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-ink-600)] bg-[rgba(8,11,15,0.86)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M3 20h18" stroke="var(--color-gold)" strokeWidth="1.6" strokeLinecap="round" />
            <path
              d="M6 20V9.5L12 5l6 4.5V20"
              stroke="var(--color-gold)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M9.5 20v-5h5v5" stroke="var(--color-gold-dim)" strokeWidth="1.4" />
          </svg>
          <span className="text-[15px] font-semibold tracking-tight">
            Neev
            <span className="ml-1.5 text-[11px] font-normal text-[var(--color-faint)]">नींव</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-1.5 text-[13px] text-[var(--color-muted)] transition-colors hover:bg-[rgba(255,255,255,0.04)] hover:text-[var(--color-slate-fg)]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto w-full max-w-xs">
          <SearchBox />
        </div>
      </div>
    </header>
  );
}
