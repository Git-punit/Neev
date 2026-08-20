import Link from 'next/link';
import { listCities, listLocalities } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { EmptyState, Panel, SectionHeading } from '@/components/ui';
import { pct, psf } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function LocalitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string }>;
}) {
  const { city } = await searchParams;
  const selected = city ?? null;

  const [cities, localities] = await Promise.all([
    safe(() => listCities()),
    safe(() => listLocalities(selected, CURRENT_QUARTER)),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">Localities</h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--color-muted)]">
          Micromarkets across eight Indian cities, with the current median asking rate and how much
          of the local supply has stopped moving.
        </p>
      </div>

      {cities.ok ? (
        <div className="flex flex-wrap gap-2">
          <Chip href="/localities" active={!selected}>
            All cities
          </Chip>
          {cities.data.map((c) => (
            <Chip
              key={c.name}
              href={`/localities?city=${encodeURIComponent(c.name)}`}
              active={selected === c.name}
            >
              {c.name}
            </Chip>
          ))}
        </div>
      ) : null}

      <Panel>
        <SectionHeading
          title={selected ?? 'Every locality'}
          subtitle={localities.ok ? `${localities.data.length} micromarkets.` : undefined}
        />
        {!localities.ok ? (
          <DatabaseError error={localities.error} />
        ) : localities.data.length === 0 ? (
          <EmptyState title="No localities" body="Nothing recorded for this city yet." />
        ) : (
          <div className="overflow-x-auto border-t border-[var(--color-ink-600)]">
            <table className="w-full min-w-[42rem] text-[13px]">
              <thead>
                <tr className="text-left text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
                  <th className="px-5 py-3 font-medium">Locality</th>
                  <th className="px-5 py-3 font-medium">Micromarket</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Median rate</th>
                  <th className="numeric px-5 py-3 text-right font-medium">YoY</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Projects</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Stalled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-ink-600)]">
                {localities.data.map((l) => (
                  <tr key={l.id} className="transition-colors hover:bg-[rgba(255,255,255,0.025)]">
                    <td className="px-5 py-3.5">
                      <Link href={`/localities/${l.id}`} className="font-medium hover:text-[var(--color-gold)]">
                        {l.name}
                      </Link>
                      <div className="text-[11px] text-[var(--color-faint)]">{l.city_name}</div>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--color-muted)]">{l.micromarket}</td>
                    <td className="numeric px-5 py-3.5 text-right">{psf(l.median_psf)}</td>
                    <td className="numeric px-5 py-3.5 text-right text-[var(--color-good)]">
                      {pct(l.yoy_growth)}
                    </td>
                    <td className="numeric px-5 py-3.5 text-right">{l.project_count}</td>
                    <td
                      className={`numeric px-5 py-3.5 text-right ${
                        l.stalled_count > 0 ? 'text-[var(--color-bad)]' : 'text-[var(--color-faint)]'
                      }`}
                    >
                      {l.stalled_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function Chip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3.5 py-1.5 text-[12px] transition-colors ${
        active
          ? 'border-[var(--color-gold-dim)] bg-[rgba(224,180,76,0.12)] text-[var(--color-gold)]'
          : 'border-[var(--color-ink-600)] text-[var(--color-muted)] hover:bg-[rgba(255,255,255,0.04)]'
      }`}
    >
      {children}
    </Link>
  );
}
