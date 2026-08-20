import type { NextRequest } from 'next/server';
import { handle, requiredParam } from '@/lib/api';
import { findConnection } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  return handle(async () => {
    const sp = request.nextUrl.searchParams;
    const from = requiredParam(sp, 'from');
    const to = requiredParam(sp, 'to');
    return { path: await findConnection(from, to) };
  });
}
