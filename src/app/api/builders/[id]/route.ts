import { handle } from '@/lib/api';
import { getBuilderTrust } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    return { builder: await getBuilderTrust(id) };
  });
}
