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
        <h1 className="display text-[32px] leading-tight">Localities</h1>
        <p className="mt-3 max-w-[64ch] text-[14.5px] leading-[1.7] text-[var(--color-ink-soft)]">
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
          <div className="overflow-x-auto border-t border-[var(--color-rule)]">
            <table className="ledger w-full min-w-[42rem] text-[13px]">
              <thead>
                <tr className="text-left eyebrow">
                  <th className="px-5 py-3 font-medium">Locality</th>
                  <th className="px-5 py-3 font-medium">Micromarket</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Median rate</th>
                  <th className="numeric px-5 py-3 text-right font-medium">YoY</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Projects</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Stalled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-rule)]">
                {localities.data.map((l) => (
                  <tr key={l.id} className="transition-colors hover:bg-[rgba(23,20,15,0.03)]">
                    <td className="px-5 py-3.5">
                      <Link href={`/localities/${l.id}`} className="font-medium hover:text-[var(--color-accent)] hover:underline underline-offset-4">
                        {l.name}
                      </Link>
                      <div className="text-[11px] text-[var(--color-ink-faint)]">{l.city_name}</div>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--color-ink-soft)]">{l.micromarket}</td>
                    <td className="numeric px-5 py-3.5 text-right">{psf(l.median_psf)}</td>
                    <td className="numeric px-5 py-3.5 text-right text-[var(--color-pos)]">
                      {pct(l.yoy_growth)}
                    </td>
                    <td className="numeric px-5 py-3.5 text-right">{l.project_count}</td>
                    <td
                      className={`numeric px-5 py-3.5 text-right ${
                        l.stalled_count > 0 ? 'text-[var(--color-neg)]' : 'text-[var(--color-ink-faint)]'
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
      className={`border px-3.5 py-1.5 text-[12px] transition-colors ${
        active
          ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-paper)]'
          : 'border-[var(--color-rule-strong)] text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]'
      }`}
    >
      {children}
    </Link>
  );
}
