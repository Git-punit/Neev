import { listBuilders, listLocalities } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { EstimatorForm } from '@/components/EstimatorForm';

export const dynamic = 'force-dynamic';

export default async function EstimatorPage() {
  const [localities, builders] = await Promise.all([
    safe(() => listLocalities(null, CURRENT_QUARTER)),
    safe(() => listBuilders(null, 100)),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-[32px] leading-tight">Price estimator</h1>
        <p className="mt-3 max-w-[64ch] text-[14.5px] leading-[1.7] text-[var(--color-ink-soft)]">
          A locality median, adjusted for unit size, for the premium the builder actually commands
          over its neighbours, and for what its delivery record is worth as negotiating room. Every
          input is derived from the graph, and every adjustment is shown.
        </p>
      </div>

      {!localities.ok ? (
        <DatabaseError error={localities.error} />
      ) : !builders.ok ? (
        <DatabaseError error={builders.error} />
      ) : (
        <EstimatorForm
          localities={localities.data.map((l) => ({
            id: l.id,
            label: l.name,
            group: l.city_name,
          }))}
          builders={builders.data
            .filter((b) => b.project_count > 0)
            .map((b) => ({ id: b.id, label: b.name, group: b.hq_city }))}
        />
      )}
    </div>
  );
}
