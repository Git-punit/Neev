import type { NextRequest } from 'next/server';
import { handle } from '@/lib/api';
import { listBuilders } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const city = request.nextUrl.searchParams.get('city');
  return handle(async () => ({ builders: await listBuilders(city) }));
}
