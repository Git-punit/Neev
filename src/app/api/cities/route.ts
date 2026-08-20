import { handle } from '@/lib/api';
import { listCities } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export function GET() {
  return handle(async () => ({ cities: await listCities() }));
}
