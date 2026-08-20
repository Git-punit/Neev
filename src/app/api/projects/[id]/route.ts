import { handle } from '@/lib/api';
import { getProject, getProjectDetail, getContractorContagion } from '@/lib/queries';
import { CURRENT_QUARTER } from '@/lib/config';

export const dynamic = 'force-dynamic';

export function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const [project, detail, contagion] = await Promise.all([
      getProject(id, CURRENT_QUARTER),
      getProjectDetail(id, CURRENT_QUARTER),
      getContractorContagion(id),
    ]);
    return { project, detail, contagion };
  });
}
