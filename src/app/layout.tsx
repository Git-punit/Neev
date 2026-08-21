import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Neev — builder provenance for Indian real estate',
  description:
    'Trace who is really behind a housing project in India: shared directors, joint ventures, stalled sites and what the builder’s record is worth in rupees per square foot.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main className="mx-auto max-w-6xl px-5 py-9">{children}</main>
        <footer className="mx-auto max-w-6xl px-5 pt-10 pb-16">
          <div className="rule-heavy grid gap-6 pt-5 md:grid-cols-[1fr_auto]">
            <p className="max-w-2xl text-[12px] leading-[1.65] text-[var(--color-ink-soft)]">
              <span className="eyebrow mr-2">Note on sources</span>
              Cities, localities and price levels are real. Every company, director, project and
              court case in this graph is synthetic. Real developers are not named, because this
              application asserts insolvency and litigation. Nothing here is advice about an
              actual company.
            </p>
            <p className="text-[11px] tracking-[0.08em] text-[var(--color-ink-faint)] uppercase md:text-right">
              Neev
              <br />
              Built on CognoDB
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
