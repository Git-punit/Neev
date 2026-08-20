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
    <div className="space-y-10">
      {/* Lede */}
      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-12">
        <div>
          <p className="eyebrow">A field guide to who is building your flat</p>
          <h1 className="display mt-3 max-w-[19ch] text-[40px] leading-[1.08] sm:text-[50px]">
            The company dies. The directors don’t.
          </h1>
          <div className="mt-5 max-w-[62ch] space-y-3.5 text-[15px] leading-[1.72] text-[var(--color-ink-soft)]">
            <p>
              When an Indian developer collapses, what fails is a legal entity. The people behind it
              register a new one, buy new land, and start selling again. RERA made project
              registration mandatory. It did not make corporate structure visible.
            </p>
            <p>
              Neev maps developers, the people on their boards, their joint ventures, the
              contractors on their sites and the tribunals they end up in. Then it prices a flat
              against that record instead of the brochure.
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/estimator"
              className="border-2 border-[var(--color-ink)] bg-[var(--color-ink)] px-5 py-2.5 text-[13px] font-medium text-[var(--color-paper)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)]"
            >
              Price a flat
            </Link>
            <Link href="/builders" className="text-[13.5px] underline-offset-4 hover:underline">
              Browse builders
            </Link>
            <Link href="/network" className="text-[13.5px] underline-offset-4 hover:underline">
              Trace a connection
            </Link>
          </div>
        </div>

        {/* Worked example, set as a sidebar note */}
        <aside className="border-l-2 border-[var(--color-accent)] pl-4 lg:pl-5">
          <p className="eyebrow" style={{ color: 'var(--color-accent)' }}>
            The shape of the problem
          </p>
          <p className="mt-2.5 text-[12.5px] leading-[1.7] text-[var(--color-ink-soft)]">
            A buyer comparing two under-construction projects sees two clean websites. The signal
            that separates them is not a property attribute. It is a path:
          </p>
          <p className="mt-3 font-mono text-[11px] leading-[1.8] text-[var(--color-ink)]">
            Builder A
            <br />
            <span className="text-[var(--color-accent)]">↑ director of</span>
            <br />
            Meera Iyer
            <br />
            <span className="text-[var(--color-accent)]">↓ director of</span>
            <br />
            Builder B <span className="text-[var(--color-neg)]">(insolvent)</span>
          </p>
          <p className="mt-3 text-[12.5px] leading-[1.7] text-[var(--color-ink-soft)]">
            Two hops. Invisible in a listings table.
          </p>
        </aside>
      </section>

      {/* By the numbers */}
      {overview.ok ? (
        <Panel>
          <div className="border-b border-[var(--color-rule)] px-5 py-2.5">
            <span className="eyebrow">In the graph</span>
          </div>
          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--color-rule)] sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
            <Stat label="Builders" value={overview.data?.builders ?? 0} />
            <Stat label="Projects" value={overview.data?.projects ?? 0} />
            <Stat
              label="Stalled"
              value={overview.data?.stalled ?? 0}
              tone="bad"
              hint="including cancelled"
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
          index="01"
          title="Selling today, connected to an insolvency"
          subtitle="Active builders with homes currently under construction that sit within three hops of a builder already in insolvency, through a shared director, a joint venture, or a holding company."
        />
        {!exposed.ok ? (
          <DatabaseError error={exposed.error} />
        ) : exposed.data.length === 0 ? (
          <EmptyState
            title="No exposed builders in this dataset"
            body="Every active builder with live inventory is more than three hops from an insolvent entity."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="ledger w-full min-w-[42rem] text-[13px]">
              <thead>
                <tr className="border-b border-[var(--color-rule)] text-left">
                  <th className="eyebrow px-5 py-2.5">Builder</th>
                  <th className="eyebrow px-5 py-2.5">Live inventory</th>
                  <th className="eyebrow px-5 py-2.5">Connected to</th>
                  <th className="eyebrow px-5 py-2.5 text-right">Distance</th>
                </tr>
              </thead>
              <tbody>
                {exposed.data.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--color-rule)]">
                    <td className="px-5 py-3">
                      <Link
                        href={`/builders/${row.id}`}
                        className="font-medium underline-offset-4 hover:text-[var(--color-accent)] hover:underline underline-offset-4 hover:underline"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="numeric px-5 py-3 text-[var(--color-ink-soft)]">
                      {row.live_projects} project{row.live_projects === 1 ? '' : 's'},{' '}
                      {row.live_units.toLocaleString('en-IN')} units
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/builders/${row.linked_id}`}
                        className="text-[var(--color-neg)] underline-offset-4 hover:underline"
                      >
                        {row.linked_to}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Badge tone={row.hops <= 2 ? 'bad' : 'warn'}>
                        {row.hops} hop{row.hops === 1 ? '' : 's'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel>
        <SectionHeading index="02" title="What else is in here" />
        <ol className="divide-y divide-[var(--color-rule)]">
          <Entry
            n="i"
            title="Trust rating"
            href="/builders"
            cta="See the directory"
            body="Delivery record, average slippage, litigation weighted by forum, regulatory action, and risk inherited from connected entities. One number, with every deduction shown and traceable to something in the graph."
          />
          <Entry
            n="ii"
            title="Graph-priced estimate"
            href="/estimator"
            cta="Run an estimate"
            body="A locality median is thin data. Where a locality has too few comparable listings, the estimator walks one hop out along ADJACENT_TO and widens the basket rather than guessing."
          />
          <Entry
            n="iii"
            title="Connection tracer"
            href="/network"
            cta="Trace two builders"
            body="Pick any two developers and see the shortest chain of directors, joint ventures and holdings between them. A path of unknown length, which SQL cannot express in one query."
          />
        </ol>
      </Panel>
    </div>
  );
}

function Entry({
  n,
  title,
  body,
  href,
  cta,
}: {
  n: string;
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <li className="flex gap-4 px-5 py-4">
      <span className="mt-[3px] w-5 shrink-0 text-[12px] text-[var(--color-ink-faint)] italic">
        {n}.
      </span>
      <div>
        <h3 className="display text-[16px]">{title}</h3>
        <p className="mt-1.5 max-w-[68ch] text-[13px] leading-[1.65] text-[var(--color-ink-soft)]">
          {body}
        </p>
        <Link
          href={href}
          className="mt-2 inline-block text-[12.5px] text-[var(--color-accent)] underline-offset-4 hover:underline"
        >
          {cta}
        </Link>
      </div>
    </li>
  );
}
