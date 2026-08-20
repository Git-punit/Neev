import type { NextRequest } from 'next/server';
import { handle } from '@/lib/api';
import { listProjects } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  return handle(async () => ({
    projects: await listProjects({
      builderId: sp.get('builderId'),
      localityId: sp.get('localityId'),
      city: sp.get('city'),
      status: sp.get('status'),
      quarter: CURRENT_QUARTER,
    }),
  }));
}
