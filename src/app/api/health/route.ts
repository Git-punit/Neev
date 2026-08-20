import { NextResponse } from 'next/server';
import { verifyConnectivity } from '@/lib/neo4j';
import { toAppError } from '@/lib/errors';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await verifyConnectivity();
    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    const appError = toAppError(err);
    return NextResponse.json(
      { status: 'degraded', ...appError.toJSON() },
      { status: appError.status },
    );
  }
}
