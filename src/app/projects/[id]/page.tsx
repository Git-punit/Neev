import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getBuilderTrust,
  getContractorContagion,
  getProject,
  getProjectDetail,
} from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { Badge, EmptyState, Panel, SectionHeading, Stat } from '@/components/ui';
import { psf, rupees, statusTone, titleCase } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const project = await safe(() => getProject(id, CURRENT_QUARTER));
  if (!project.ok && project.error.kind === 'not_found') notFound();
  if (!project.ok) return <DatabaseError error={project.error} />;

  const p = project.data;
  const [detail, contagion, trust] = await Promise.all([
    safe(() => getProjectDetail(id, CURRENT_QUARTER)),
    safe(() => getContractorContagion(id)),
    safe(() => getBuilderTrust(p.builder_id)),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href={`/builders/${p.builder_id}`} className="text-[12px] text-[var(--color-muted)]">
            ← {p.builder_name}
          </Link>
          <h1 className="mt-2 text-[28px] font-semibold tracking-tight">{p.name}</h1>
          <p className="mt-1.5 text-[13px] text-[var(--color-muted)]">
            <Link href={`/localities/${p.locality_id}`} className="hover:text-[var(--color-gold)]">
              {p.locality_name}
            </Link>
            , {p.city_name} · {titleCase(p.segment)} segment · {p.units} units
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={statusTone(p.status)}>{titleCase(p.status)}</Badge>
          {p.rera_id ? (
            <Badge tone="neutral" title={p.rera_id}>
              RERA registered
            </Badge>
          ) : (
            <Badge tone="bad">No RERA number</Badge>
          )}
        </div>
      </div>

      <Panel>
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--color-ink-600)] sm:grid-cols-4 sm:divide-y-0">
          <Stat label="Launched" value={p.launch_year} />
          <Stat
            label="Promised"
            value={p.promised_possession_year}
            hint={p.possession_year ? `handed over ${p.possession_year}` : 'not yet handed over'}
          />
          <Stat
            label="Slippage"
            value={p.delay_months > 0 ? `${p.delay_months} mo` : 'on time'}
            tone={p.delay_months > 12 ? 'bad' : p.delay_months > 0 ? 'warn' : 'good'}
          />
          <Stat
            label="Current ask"
            value={p.latest_psf ? psf(p.latest_psf) : '—'}
            tone="gold"
            hint={CURRENT_QUARTER}
          />
        </div>
        {p.rera_id ? (
          <p className="hairline px-5 py-3 font-mono text-[11px] text-[var(--color-faint)]">
            {p.rera_id}
          </p>
        ) : null}
      </Panel>

      {trust.ok ? (
        <Panel>
          <SectionHeading
            title="Who is building it"
            action={
              <Link
                href={`/builders/${trust.data.id}`}
                className="text-[13px] font-medium text-[var(--color-gold)]"
              >
                Full profile →
              </Link>
            }
          />
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 px-5 pb-5">
            <div>
              <div className="text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
                Trust score
              </div>
              <div className="numeric mt-1 text-[28px] font-semibold">
                {trust.data.trust_score}
                <span className="text-[15px] text-[var(--color-faint)]">/100</span>
              </div>
            </div>
            <Badge tone={trust.data.band === 'Strong' ? 'good' : trust.data.band === 'High risk' ? 'bad' : 'warn'}>
              {trust.data.band}
            </Badge>
            <p className="max-w-xl flex-1 text-[13px] leading-relaxed text-[var(--color-muted)]">
              {trust.data.deductions.length === 0
                ? `${trust.data.name} has no stalled sites, material delays or open cases in the graph.`
                : trust.data.deductions
                    .slice(0, 2)
                    .map((d) => d.detail)
                    .join(' ')}
            </p>
          </div>
        </Panel>
      ) : null}

      {detail.ok && detail.data.configs.length > 0 ? (
        <Panel>
          <SectionHeading title="Configurations" subtitle={`Asking prices for ${CURRENT_QUARTER}.`} />
          <div className="overflow-x-auto border-t border-[var(--color-ink-600)]">
            <table className="w-full min-w-[32rem] text-[13px]">
              <thead>
                <tr className="text-left text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Carpet area</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Rate</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Indicative price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-ink-600)]">
                {detail.data.configs.map((c) => (
                  <tr key={`${c.bhk}-${c.carpet_area_sqft}`}>
                    <td className="px-5 py-3.5 font-medium">{c.bhk} BHK</td>
                    <td className="numeric px-5 py-3.5 text-right text-[var(--color-muted)]">
                      {c.carpet_area_sqft} sq ft
                    </td>
                    <td className="numeric px-5 py-3.5 text-right">{psf(c.psf)}</td>
                    <td className="numeric px-5 py-3.5 text-right text-[var(--color-gold)]">
                      {rupees(c.psf * c.carpet_area_sqft)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <Panel>
        <SectionHeading
          title="Execution contagion"
          subtitle="Other sites run by the same contractors — and whether any of those have stopped. A contractor stretched across a stalled project is a leading indicator for this one."
        />
        {!contagion.ok ? (
          <DatabaseError error={contagion.error} />
        ) : contagion.data.length === 0 ? (
          <EmptyState
            title="No contagion found"
            body="None of the contractors on this site are working on a stalled or cancelled project elsewhere in the graph."
          />
        ) : (
          <ul className="divide-y divide-[var(--color-ink-600)] border-t border-[var(--color-ink-600)]">
            {contagion.data.map((c) => (
              <li key={`${c.contractor_id}-${c.project_id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5">
                <span className="text-[13px] font-medium">{c.contractor_name}</span>
                <span className="text-[12px] text-[var(--color-faint)]">also on</span>
                <Link
                  href={`/projects/${c.project_id}`}
                  className="text-[13px] hover:text-[var(--color-gold)]"
                >
                  {c.project_name}
                </Link>
                <span className="text-[12px] text-[var(--color-muted)]">
                  by {c.builder_name}, {c.locality_name}
                </span>
                <Badge tone="bad">{titleCase(c.project_status)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {detail.ok && (detail.data.cases.length > 0 || detail.data.actions.length > 0) ? (
        <Panel>
          <SectionHeading title="Disputes and regulatory action" subtitle="Filed against this project." />
          <ul className="divide-y divide-[var(--color-ink-600)] border-t border-[var(--color-ink-600)]">
            {detail.data.cases.map((c, i) => (
              <li key={`case-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5">
                <Badge tone={c.status === 'open' ? 'bad' : 'neutral'}>{c.forum}</Badge>
                <span className="text-[13px]">{titleCase(c.type)}</span>
                <span className="text-[12px] text-[var(--color-faint)]">{c.year}</span>
                <span className="numeric ml-auto text-[12px] text-[var(--color-muted)]">
                  ₹{c.claim_cr} Cr claimed · {c.status}
                </span>
              </li>
            ))}
            {detail.data.actions.map((a, i) => (
              <li key={`action-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5">
                <Badge tone="warn">{a.authority}</Badge>
                <span className="text-[13px]">{titleCase(a.type)}</span>
                <span className="text-[12px] text-[var(--color-faint)]">{a.year}</span>
                <span className="numeric ml-auto text-[12px] text-[var(--color-muted)]">
                  ₹{a.amount_lakh} lakh
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {detail.ok && detail.data.contractors.length > 0 ? (
        <Panel>
          <SectionHeading title="On site" />
          <div className="flex flex-wrap gap-2 px-5 pb-5">
            {detail.data.contractors.map((c) => (
              <span
                key={c.id}
                className="rounded-lg border border-[var(--color-ink-600)] px-3 py-1.5 text-[12px] text-[var(--color-muted)]"
              >
                {c.name}
                <span className="text-[var(--color-faint)]"> · {c.scope}</span>
              </span>
            ))}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
