import { listBuilders } from '@/lib/queries';
import { safe } from '@/lib/safe';
import { DatabaseError } from '@/components/DatabaseError';
import { ConnectionExplorer } from '@/components/ConnectionExplorer';

export const dynamic = 'force-dynamic';

export default async function NetworkPage() {
  const builders = await safe(() => listBuilders(null, 100));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-[32px] leading-tight">Connection tracer</h1>
        <p className="mt-3 max-w-[64ch] text-[14.5px] leading-[1.7] text-[var(--color-ink-soft)]">
          Corporate structure in Indian real estate is deliberately layered. A developer that
          collapses rarely disappears. The same people register a new company and keep selling.
          This finds the chain between any two of them.
        </p>
      </div>

      {!builders.ok ? (
        <DatabaseError error={builders.error} />
      ) : (
        <ConnectionExplorer
          builders={builders.data.map((b) => ({ id: b.id, label: b.name }))}
        />
      )}
    </div>
  );
}
