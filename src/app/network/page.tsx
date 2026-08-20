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
        <h1 className="text-[26px] font-semibold tracking-tight">Connection tracer</h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--color-muted)]">
          Corporate structure in Indian real estate is deliberately layered. A developer that
          collapses rarely disappears — the same people register a new company and keep selling.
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
