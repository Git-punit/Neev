import { NextResponse } from 'next/server';
import { AppError, toAppError } from './errors';

/**
 * Single place where a thrown error becomes an HTTP response. Every route
 * handler wraps its body in this, so an unreachable database always produces a
 * 503 with a usable message instead of an opaque 500.
 */
export async function handle<T>(fn: () => Promise<T>): Promise<NextResponse> {
  try {
    return NextResponse.json(await fn());
  } catch (err) {
    const appError = toAppError(err);
    if (appError.kind === 'query_failed') console.error('[api]', appError.message);
    return NextResponse.json(appError.toJSON(), { status: appError.status });
  }
}

export function requiredParam(params: URLSearchParams, name: string): string {
  const value = params.get(name)?.trim();
  if (!value) throw AppError.badRequest(`Missing required query parameter "${name}".`);
  return value;
}
