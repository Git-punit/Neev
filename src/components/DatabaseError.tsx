import type { AppError } from '@/lib/errors';
import { ErrorState, Panel } from './ui';

const TITLES: Record<string, string> = {
  not_configured: 'Connection details are missing',
  unreachable: 'The graph database is unreachable',
  unauthorized: 'The database rejected these credentials',
  not_found: 'Not found',
  bad_request: 'That request was not valid',
  query_failed: 'The query could not be completed',
};

export function DatabaseError({ error }: { error: AppError }) {
  return (
    <Panel>
      <ErrorState
        title={TITLES[error.kind] ?? 'Something went wrong'}
        body={error.message}
        hint={error.hint}
      />
    </Panel>
  );
}
