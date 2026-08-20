import { handle } from '@/lib/api';
import { getLocality } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';

export const dynamic = 'force-dynamic';

export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    return { locality: await getLocality(id, CURRENT_QUARTER) };
  });
}
