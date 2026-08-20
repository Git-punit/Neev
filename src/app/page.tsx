import Link from 'next/link';
import { getExposedBuilders, getOverview } from '@/lib/queries';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { Badge, EmptyState, Panel, SectionHeading, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [overview, exposed] = await Promise.all([
    safe(() => getOverview()),
    safe(() => getExposedBuilders()),
  ]);

  return (
    <div className="space-y-8">
      <section className="pt-4 pb-2">
        <Badge tone="gold">Builder provenance · India</Badge>
        <h1 className="mt-4 max-w-3xl text-[34px] leading-[1.15] font-semibold tracking-tight sm:text-[42px]">
          The riskiest thing about an under-construction flat is{' '}
          <span className="text-[var(--color-gold)]">who is building it.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--color-muted)]">
          Neev maps Indian developers, the people on their boards, their joint ventures, the
          contractors on site, and the tribunals they end up in — then prices a flat against that
          record instead of the brochure. A new company with a clean website can still share two
          directors with a builder already in insolvency; that link is two hops in a graph and
          nearly invisible in a listings portal.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/estimator"
            className="rounded-lg bg-[var(--color-gold)] px-4 py-2.5 text-[13px] font-medium text-[#12100a] transition-opacity hover:opacity-90"
          >
            Price a flat
          </Link>
          <Link
            href="/builders"
            className="rounded-lg border border-[var(--color-ink-500)] px-4 py-2.5 text-[13px] font-medium transition-colors hover:bg-[rgba(255,255,255,0.04)]"
          >
            Browse builders
          </Link>
          <Link
            href="/network"
            className="rounded-lg border border-[var(--color-ink-500)] px-4 py-2.5 text-[13px] font-medium transition-colors hover:bg-[rgba(255,255,255,0.04)]"
          >
            Trace a connection
          </Link>
        </div>
      </section>

      {overview.ok ? (
        <Panel>
          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--color-ink-600)] sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
            <Stat label="Builders" value={overview.data?.builders ?? 0} />
            <Stat label="Projects" value={overview.data?.projects ?? 0} />
            <Stat
              label="Stalled"
              value={overview.data?.stalled ?? 0}
              tone="bad"
              hint="incl. cancelled"
            />
            <Stat label="Localities" value={overview.data?.localities ?? 0} />
            <Stat label="Cities" value={overview.data?.cities ?? 0} />
            <Stat
              label="Board seats"
              value={overview.data?.directorships ?? 0}
              hint="the lineage edges"
            />
          </div>
        </Panel>
      ) : (
        <DatabaseError error={overview.error} />
      )}

      <Panel>
        <SectionHeading
          title="Selling today, connected to an insolvency"
          subtitle="Active builders with homes currently under construction that sit within three hops of a builder already in insolvency — through a shared director, a joint venture, or a holding company."
        />
        {!exposed.ok ? (
          <DatabaseError error={exposed.error} />
        ) : exposed.data.length === 0 ? (
          <EmptyState
            title="No exposed builders in the current dataset"
            body="Every active builder with live inventory is more than three hops from an insolvent entity."
          />
        ) : (
          <ul className="divide-y divide-[var(--color-ink-600)] border-t border-[var(--color-ink-600)]">
            {exposed.data.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/builders/${row.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-[rgba(255,255,255,0.025)]"
                >
                  <span className="min-w-[13rem] flex-1">
                    <span className="block text-[14px] font-medium">{row.name}</span>
                    <span className="block text-[12px] text-[var(--color-muted)]">
                      {row.live_projects} live project{row.live_projects === 1 ? '' : 's'} ·{' '}
                      {row.live_units.toLocaleString('en-IN')} units
                    </span>
                  </span>
                  <span className="text-[12px] text-[var(--color-muted)]">
                    linked to{' '}
                    <span className="text-[var(--color-bad)]">{row.linked_to}</span>
                  </span>
                  <Badge tone={row.hops <= 2 ? 'bad' : 'warn'}>
                    {row.hops} hop{row.hops === 1 ? '' : 's'}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid gap-4 md:grid-cols-3">
        <Explainer
          title="Trust score"
          body="Delivery record, average slippage, litigation weighted by forum, RERA action, and risk inherited from connected entities — combined into one number with every deduction shown."
          href="/builders"
          cta="See the ranking"
        />
        <Explainer
          title="Graph-priced estimate"
          body="A locality median is thin data. When a locality has too few comparable listings, Neev walks one hop out along ADJACENT_TO and widens the basket rather than guessing."
          href="/estimator"
          cta="Run an estimate"
        />
        <Explainer
          title="Connection tracer"
          body="Pick any two builders and see the shortest chain of directors, joint ventures and holdings between them — a path of unknown length that SQL cannot express in one query."
          href="/network"
          cta="Trace two builders"
        />
      </div>
    </div>
  );
}

function Explainer({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <Panel className="flex flex-col p-5">
      <h3 className="text-[14px] font-semibold">{title}</h3>
      <p className="mt-2 flex-1 text-[13px] leading-relaxed text-[var(--color-muted)]">{body}</p>
      <Link href={href} className="mt-4 text-[13px] font-medium text-[var(--color-gold)]">
        {cta} →
      </Link>
    </Panel>
  );
}
