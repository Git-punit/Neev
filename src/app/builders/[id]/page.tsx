import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getBuilderTrust,
  getEgoNetwork,
  getLineage,
  listProjects,
} from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { GraphCanvas } from '@/components/GraphCanvas';
import { TrustRating } from '@/components/TrustRating';
import { Badge, Bar, EmptyState, Panel, SectionHeading, Stat } from '@/components/ui';
import { psf, relationLabel, statusTone, titleCase } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function BuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const trust = await safe(() => getBuilderTrust(id));
  if (!trust.ok && trust.error.kind === 'not_found') notFound();
  if (!trust.ok) return <DatabaseError error={trust.error} />;

  const builder = trust.data;
  const [lineage, network, projects] = await Promise.all([
    safe(() => getLineage(id, 3)),
    safe(() => getEgoNetwork(id)),
    safe(() => listProjects({ builderId: id, quarter: CURRENT_QUARTER, limit: 40 })),
  ]);

  const worstDeduction = builder.deductions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/builders" className="text-[12px] text-[var(--color-ink-soft)]">
            ← All builders
          </Link>
          <h1 className="display mt-2 text-[34px] leading-tight">{builder.name}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--color-ink-soft)]">
            <span>Headquartered in {builder.hq_city}</span>
            <span className="text-[var(--color-rule-strong)]">·</span>
            <span>Incorporated {builder.founded_year}</span>
            <span className="text-[var(--color-rule-strong)]">·</span>
            <span className="font-mono text-[11px]">{builder.cin}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Badge tone={statusTone(builder.status)}>{builder.status}</Badge>
          {builder.listed ? <Badge tone="gold">Listed</Badge> : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Panel className="flex flex-col px-5 py-5">
          <div className="eyebrow">Trust rating</div>
          <div className="mt-3">
            <TrustRating score={builder.trust_score} band={builder.band} />
          </div>
          <p className="hairline mt-5 pt-4 text-[12.5px] leading-[1.6] text-[var(--color-ink-soft)]">
            {worstDeduction
              ? `Biggest drag: ${worstDeduction.label.toLowerCase()}, costing ${worstDeduction.points} points.`
              : 'Nothing in the graph counts against this builder.'}
          </p>
        </Panel>

        <Panel>
          <SectionHeading
            title="How the score is built"
            subtitle="Starts at 100, loses points for each signal found in the graph, and gains up to 10 back for a long delivery record."
          />
          <div className="space-y-3.5 px-5 pb-5">
            {builder.deductions.length === 0 ? (
              <p className="text-[13px] text-[var(--color-ink-soft)]">
                Nothing in the graph counts against this builder: no stalled sites, no material
                delays, no open litigation, no regulatory action, and no risky connections.
              </p>
            ) : (
              builder.deductions.map((d) => (
                <div key={d.label}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-[13px] font-medium">{d.label}</span>
                    <span className="numeric text-[13px] text-[var(--color-neg)]">
                      −{d.points}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <Bar value={(d.points / 60) * 100} tone="bad" />
                  </div>
                  <p className="mt-1.5 text-[12px] text-[var(--color-ink-soft)]">{d.detail}</p>
                </div>
              ))
            )}
          </div>
          <div className="grid grid-cols-2 divide-x divide-[var(--color-rule)] border-t border-[var(--color-rule)] sm:grid-cols-4">
            <Stat label="Projects" value={builder.total_projects} />
            <Stat label="Delivered" value={builder.delivered_count} tone="good" />
            <Stat
              label="Avg delay"
              value={`${builder.avg_delay_months.toFixed(1)} mo`}
              tone={builder.avg_delay_months > 12 ? 'bad' : 'neutral'}
            />
            <Stat
              label="Open cases"
              value={builder.open_cases}
              tone={builder.open_cases > 0 ? 'warn' : 'neutral'}
            />
          </div>
        </Panel>
      </div>

      <Panel>
        <SectionHeading
          title="Corporate network"
          subtitle="Directors, joint ventures and holding links within two hops. Red marks an entity with stalled projects or an insolvency; click any connected builder to open it."
        />
        {!network.ok ? (
          <DatabaseError error={network.error} />
        ) : (
          <GraphCanvas payload={network.data} focusId={builder.id} />
        )}
      </Panel>

      <Panel>
        <SectionHeading
          title="What the connections lead to"
          subtitle="Every builder reachable within three hops, and what its own portfolio looks like. This is the query a buyer cannot run on a listings site."
        />
        {!lineage.ok ? (
          <DatabaseError error={lineage.error} />
        ) : lineage.data.length === 0 ? (
          <EmptyState
            title="No corporate links recorded"
            body="This builder shares no directors, joint ventures or holding structures with anyone else in the graph."
          />
        ) : (
          <ul className="divide-y divide-[var(--color-rule)] border-t border-[var(--color-rule)]">
            {lineage.data.map((hit) => (
              <li key={hit.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Link
                    href={`/builders/${hit.id}`}
                    className="text-[14px] font-medium hover:text-[var(--color-accent)] hover:underline underline-offset-4"
                  >
                    {hit.name}
                  </Link>
                  <Badge tone={hit.risk_flag ? 'bad' : 'neutral'}>
                    {hit.hops} hop{hit.hops === 1 ? '' : 's'}
                  </Badge>
                  {hit.status === 'insolvent' ? <Badge tone="bad">insolvent</Badge> : null}
                  <span className="ml-auto text-[12px] text-[var(--color-ink-soft)]">
                    {hit.project_count} projects
                    {hit.stalled_count > 0 ? (
                      <span className="text-[var(--color-neg)]">
                        {' '}
                        · {hit.stalled_count} stalled
                      </span>
                    ) : null}
                    {hit.open_cases > 0 ? (
                      <span className="text-[var(--color-caution)]">
                        {' '}
                        · {hit.open_cases} open cases
                      </span>
                    ) : null}
                  </span>
                </div>
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-[var(--color-ink-faint)]">
                  {hit.path_names.map((name, i) => (
                    <span key={`${name}-${i}`}>
                      {name}
                      {i < hit.via.length ? (
                        <span className="text-[var(--color-accent-soft)]">
                          {' '}
                          —{relationLabel(hit.via[i])}→{' '}
                        </span>
                      ) : null}
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel>
        <SectionHeading
          title="Portfolio"
          subtitle="Projects where this company is the primary developer."
        />
        {!projects.ok ? (
          <DatabaseError error={projects.error} />
        ) : projects.data.length === 0 ? (
          <EmptyState title="No projects recorded" body="This entity has never filed a project in the graph." />
        ) : (
          <div className="overflow-x-auto border-t border-[var(--color-rule)]">
            <table className="ledger w-full min-w-[44rem] text-[13px]">
              <thead>
                <tr className="text-left eyebrow">
                  <th className="px-5 py-3 font-medium">Project</th>
                  <th className="px-5 py-3 font-medium">Locality</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Delay</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-rule)]">
                {projects.data.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-[rgba(23,20,15,0.03)]">
                    <td className="px-5 py-3.5">
                      <Link href={`/projects/${p.id}`} className="font-medium hover:text-[var(--color-accent)] hover:underline underline-offset-4">
                        {p.name}
                      </Link>
                      <div className="text-[11px] text-[var(--color-ink-faint)]">
                        launched {p.launch_year} · {p.units} units
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--color-ink-soft)]">
                      <Link href={`/localities/${p.locality_id}`} className="hover:text-[var(--color-accent)] hover:underline underline-offset-4">
                        {p.locality_name}
                      </Link>
                      <div className="text-[11px] text-[var(--color-ink-faint)]">{p.city_name}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={statusTone(p.status)}>{titleCase(p.status)}</Badge>
                    </td>
                    <td
                      className={`numeric px-5 py-3.5 text-right ${
                        p.delay_months > 12 ? 'text-[var(--color-neg)]' : 'text-[var(--color-ink-soft)]'
                      }`}
                    >
                      {p.delay_months > 0 ? `${p.delay_months} mo` : '—'}
                    </td>
                    <td className="numeric px-5 py-3.5 text-right text-[var(--color-ink-soft)]">
                      {p.latest_psf ? psf(p.latest_psf) : '—'}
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
