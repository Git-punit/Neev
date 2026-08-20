import type { NextRequest } from 'next/server';
import { handle } from '@/lib/api';
import { getLineage } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const hops = Number(request.nextUrl.searchParams.get('hops') ?? 3);
  return handle(async () => {
    const { id } = await params;
    return { lineage: await getLineage(id, hops) };
  });
}
