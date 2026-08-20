import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocality, listProjects } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { Badge, EmptyState, Panel, SectionHeading, Stat } from '@/components/ui';
import { pct, psf, statusTone, titleCase } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function LocalityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const locality = await safe(() => getLocality(id, CURRENT_QUARTER));
  if (!locality.ok && locality.error.kind === 'not_found') notFound();
  if (!locality.ok) return <DatabaseError error={locality.error} />;

  const l = locality.data;
  const projects = await safe(() =>
    listProjects({ localityId: id, quarter: CURRENT_QUARTER, limit: 40 }),
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/localities" className="text-[12px] text-[var(--color-muted)]">
          ← All localities
        </Link>
        <h1 className="mt-2 text-[28px] font-semibold tracking-tight">{l.name}</h1>
        <p className="mt-1.5 text-[13px] text-[var(--color-muted)]">
          {l.micromarket} · {l.city_name}
        </p>
      </div>

      <Panel>
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--color-ink-600)] sm:grid-cols-4 sm:divide-y-0">
          <Stat label="Median rate" value={psf(l.median_psf)} tone="gold" hint={CURRENT_QUARTER} />
          <Stat label="Annual growth" value={pct(l.yoy_growth)} tone="good" />
          <Stat label="Projects" value={l.project_count} />
          <Stat
            label="Stalled"
            value={l.stalled_count}
            tone={l.stalled_count > 0 ? 'bad' : 'neutral'}
          />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <SectionHeading
            title="Adjacent localities"
            subtitle="The one-hop neighbourhood the estimator borrows from when local data is thin."
          />
          {l.neighbours.length === 0 ? (
            <EmptyState title="No neighbours recorded" body="This locality has no ADJACENT_TO edges." />
          ) : (
            <div className="flex flex-wrap gap-2 px-5 pb-5">
              {l.neighbours.map((n) => (
                <Link
                  key={n.id}
                  href={`/localities/${n.id}`}
                  className="rounded-lg border border-[var(--color-ink-600)] px-3 py-1.5 text-[12px] text-[var(--color-muted)] transition-colors hover:border-[var(--color-gold-dim)] hover:text-[var(--color-gold)]"
                >
                  {n.name}
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <SectionHeading title="Most active builders here" />
          {l.top_builders.length === 0 ? (
            <EmptyState title="No builders" body="Nobody has filed a project in this locality." />
          ) : (
            <ul className="divide-y divide-[var(--color-ink-600)] border-t border-[var(--color-ink-600)]">
              {l.top_builders.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/builders/${b.id}`}
                    className="flex items-center justify-between px-5 py-3 transition-colors hover:bg-[rgba(255,255,255,0.025)]"
                  >
                    <span className="text-[13px]">{b.name}</span>
                    <span className="numeric text-[12px] text-[var(--color-muted)]">
                      {b.projects} project{b.projects === 1 ? '' : 's'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel>
        <SectionHeading title="Projects in this locality" />
        {!projects.ok ? (
          <DatabaseError error={projects.error} />
        ) : projects.data.length === 0 ? (
          <EmptyState title="No projects" body="Nothing has been filed here yet." />
        ) : (
          <div className="overflow-x-auto border-t border-[var(--color-ink-600)]">
            <table className="w-full min-w-[40rem] text-[13px]">
              <thead>
                <tr className="text-left text-[11px] tracking-widest text-[var(--color-faint)] uppercase">
                  <th className="px-5 py-3 font-medium">Project</th>
                  <th className="px-5 py-3 font-medium">Builder</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="numeric px-5 py-3 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-ink-600)]">
                {projects.data.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-[rgba(255,255,255,0.025)]">
                    <td className="px-5 py-3.5">
                      <Link href={`/projects/${p.id}`} className="font-medium hover:text-[var(--color-gold)]">
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--color-muted)]">
                      <Link href={`/builders/${p.builder_id}`} className="hover:text-[var(--color-gold)]">
                        {p.builder_name}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={statusTone(p.status)}>{titleCase(p.status)}</Badge>
                    </td>
                    <td className="numeric px-5 py-3.5 text-right">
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
