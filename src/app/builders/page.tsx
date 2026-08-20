import Link from 'next/link';
import { listBuilders, listCities } from '@/lib/queries';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { Badge, EmptyState, Panel, SectionHeading } from '@/components/ui';
import { statusTone } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function BuildersPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string }>;
}) {
  const { city } = await searchParams;
  const selected = city ?? null;

  const [cities, builders] = await Promise.all([
    safe(() => listCities()),
    safe(() => listBuilders(selected)),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">Builders</h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--color-muted)]">
          Every developer in the graph, with its delivery record. Open one to see its board, its
          joint ventures, and what those connections are hiding.
        </p>
      </div>

      {cities.ok ? (
        <div className="flex flex-wrap gap-2">
          <FilterChip href="/builders" active={!selected}>
            All cities
          </FilterChip>
          {cities.data.map((c) => (
            <FilterChip
              key={c.name}
              href={`/builders?city=${encodeURIComponent(c.name)}`}
              active={selected === c.name}
            >
              {c.name}
            </FilterChip>
          ))}
        </div>
      ) : null}

      <Panel>
        <SectionHeading
          title={selected ? `Active in ${selected}` : 'All builders'}
          subtitle={
            builders.ok
              ? `${builders.data.length} developer${builders.data.length === 1 ? '' : 's'}, ordered by portfolio size.`
              : undefined
          }
        />
        {!builders.ok ? (
          <DatabaseError error={builders.error} />
        ) : builders.data.length === 0 ? (
          <EmptyState
            title="No builders here"
            body={`Nothing in the graph develops in ${selected}. Try another city.`}
          />
        ) : (
          <div className="overflow-x-auto border-t border-[var(--color-ink-600)]">
            <table className="w-full min-w-[46rem] text-[13px]">
              <thead>
                <tr className="text-left text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
                  <th className="px-5 py-3 font-medium">Builder</th>
                  <th className="px-5 py-3 font-medium">Base</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Projects</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Delivered</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Stalled</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-ink-600)]">
                {builders.data.map((b) => (
                  <tr key={b.id} className="transition-colors hover:bg-[rgba(255,255,255,0.025)]">
                    <td className="px-5 py-3.5">
                      <Link href={`/builders/${b.id}`} className="font-medium hover:text-[var(--color-gold)]">
                        {b.name}
                      </Link>
                      <div className="text-[11px] text-[var(--color-faint)]">
                        since {b.founded_year}
                        {b.listed ? ' · listed' : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--color-muted)]">{b.hq_city}</td>
                    <td className="numeric px-5 py-3.5 text-right">{b.project_count}</td>
                    <td className="numeric px-5 py-3.5 text-right text-[var(--color-good)]">
                      {b.delivered_count}
                    </td>
                    <td
                      className={`numeric px-5 py-3.5 text-right ${
                        b.stalled_count > 0 ? 'text-[var(--color-bad)]' : 'text-[var(--color-faint)]'
                      }`}
                    >
                      {b.stalled_count}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={statusTone(b.status)}>{b.status}</Badge>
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

function FilterChip({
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
