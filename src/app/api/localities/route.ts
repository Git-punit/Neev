import type { NextRequest } from 'next/server';
import { handle } from '@/lib/api';
import { listLocalities } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const city = request.nextUrl.searchParams.get('city');
  return handle(async () => ({ localities: await listLocalities(city, CURRENT_QUARTER) }));
}
