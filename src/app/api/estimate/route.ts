import { z } from 'zod';
import { handle } from '@/lib/api';
import { estimatePrice } from '@/lib/queries';
import { AppError } from '@/lib/errors';
import { CURRENT_QUARTER } from '@/lib/config';

export const dynamic = 'force-dynamic';

const Body = z.object({
  localityId: z.string().min(1),
  bhk: z.number().int().min(1).max(5),
  carpetArea: z.number().min(200).max(12000),
  builderId: z.string().min(1).nullable().optional(),
});

export function POST(request: Request) {
  return handle(async () => {
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      throw AppError.badRequest(
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      );
    }
    return { estimate: await estimatePrice({ ...parsed.data, quarter: CURRENT_QUARTER }) };
  });
}
