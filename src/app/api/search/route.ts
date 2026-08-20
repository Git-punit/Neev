import type { NextRequest } from 'next/server';
import { handle } from '@/lib/api';
import { search } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? '';
  return handle(async () => ({ results: await search(q) }));
}
