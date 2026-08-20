import { ConfigurationError } from './env';

/**
 * Every failure the UI can encounter is normalised into one of these kinds, so
 * that pages and API routes can render a specific, honest message instead of a
 * generic "something went wrong".
 */
export type AppErrorKind =
  | 'not_configured'
  | 'unreachable'
  | 'unauthorized'
  | 'not_found'
  | 'bad_request'
  | 'query_failed';

export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly status: number;
  readonly hint?: string;

  constructor(kind: AppErrorKind, message: string, status: number, hint?: string) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.status = status;
    this.hint = hint;
  }

  static notFound(what: string) {
    return new AppError('not_found', `${what} was not found.`, 404);
  }

  static badRequest(message: string) {
    return new AppError('bad_request', message, 400);
  }

  toJSON() {
    return { error: { kind: this.kind, message: this.message, hint: this.hint } };
  }
}

type DriverLikeError = Error & { code?: string };

/**
 * Translates driver/configuration failures into AppError. Neo4j drivers signal
 * an unreachable server with `ServiceUnavailable` / `SessionExpired` names and
 * auth failures with a `Neo.ClientError.Security.*` code.
 */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof ConfigurationError) {
    return new AppError('not_configured', err.message, 503, 'See README → Setup.');
  }

  const e = err as DriverLikeError | undefined;
  const name = e?.name ?? '';
  const code = e?.code ?? '';
  const message = e?.message ?? 'Unknown error';

  if (code.startsWith('Neo.ClientError.Security')) {
    return new AppError(
      'unauthorized',
      'The database rejected these credentials.',
      503,
      'Check NEO4J_USERNAME and NEO4J_PASSWORD against the values shown when the CognoDB instance was created.',
    );
  }

  if (
    name === 'Neo4jError' &&
    (code === 'ServiceUnavailable' || code === 'SessionExpired')
  ) {
    return new AppError(
      'unreachable',
      'Cannot reach the graph database right now.',
      503,
      'Confirm the CognoDB instance is running and that NEO4J_URI uses the bolt+s:// scheme.',
    );
  }

  if (
    name === 'ServiceUnavailable' ||
    name === 'SessionExpired' ||
    /could not perform discovery|connection acquisition|ECONNREFUSED|ETIMEDOUT|getaddrinfo/i.test(
      message,
    )
  ) {
    return new AppError(
      'unreachable',
      'Cannot reach the graph database right now.',
      503,
      'Confirm the CognoDB instance is running and that NEO4J_URI uses the bolt+s:// scheme.',
    );
  }

  return new AppError('query_failed', message, 500);
}
