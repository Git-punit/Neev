import { AppError, toAppError } from './errors';

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };

/**
 * Server components cannot forward a thrown error's details to the browser in
 * production, so pages resolve their data through this and render an explicit
 * error panel instead of relying on the framework's generic boundary.
 */
export async function safe<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    return { ok: false, error: toAppError(err) };
  }
}
