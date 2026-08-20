import Link from 'next/link';
import { SearchBox } from './SearchBox';
import { CURRENT_QUARTER } from '@/lib/config';

const LINKS = [
  { href: '/builders', label: 'Builders' },
  { href: '/localities', label: 'Localities' },
  { href: '/estimator', label: 'Estimator' },
  { href: '/network', label: 'Connections' },
];

export function Nav() {
  return (
    <header>
      {/* Masthead */}
      <div className="mx-auto max-w-6xl px-5 pt-7 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Link href="/" className="group">
            <span className="display block text-[30px] leading-none tracking-[-0.02em]">
              Neev
              <span className="ml-2 align-[3px] text-[15px] text-[var(--color-ink-faint)]">
                नींव
              </span>
            </span>
            <span className="mt-1.5 block text-[11.5px] tracking-[0.08em] text-[var(--color-ink-soft)] uppercase">
              Builder provenance &amp; price intelligence · India
            </span>
          </Link>

          <div className="ml-auto w-full max-w-[19rem]">
            <SearchBox />
          </div>
        </div>
      </div>

      {/* Sticky navigation strip */}
      <div className="sticky top-0 z-40 border-y-2 border-[var(--color-ink)] bg-[var(--color-paper)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5">
          <nav className="flex items-center">
            {LINKS.map((link, i) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-4 py-2.5 text-[12.5px] tracking-[0.03em] transition-colors first:pl-0 hover:text-[var(--color-accent)] hover:underline underline-offset-4 ${
                  i > 0 ? 'border-l border-[var(--color-rule)]' : ''
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <span className="hidden text-[11px] tracking-[0.08em] text-[var(--color-ink-faint)] uppercase sm:block">
            Data as of {CURRENT_QUARTER}
          </span>
        </div>
      </div>
    </header>
  );
}
