import { error, json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { memoEligible } from '#lib/screening/str-doc.ts';
import { getDb, schema } from '#lib/server/db/index.ts';
import { saveScreening } from '#lib/server/screening/screen.ts';
import { draftStr } from '#lib/server/screening/str.ts';
import type { ScreeningResult } from '#lib/types.ts';
import type { RequestHandler } from './$types';

/** Drafts the Principal Officer memo. `markSuspicious` records the analyst's call, which unlocks it. */
export const POST: RequestHandler = async ({ request }) => {
	const body = z
		.object({ id: z.string(), redraft: z.boolean().optional(), markSuspicious: z.boolean().optional() })
		.safeParse(await request.json());
	if (!body.success) error(400, 'id is required');
	const [row] = await getDb()
		.select()
		.from(schema.screenings)
		.where(eq(schema.screenings.id, body.data.id))
		.limit(1);
	if (!row) error(404, 'Screening not found');
	let result = row.result as ScreeningResult;
	if (body.data.markSuspicious && !result.suspicion) {
		result = { ...result, suspicion: { markedAt: new Date().toISOString() } };
	}
	if (!memoEligible(result)) {
		error(400, 'The memo needs a prohibited risk category or an analyst marking the case suspicious');
	}
	if (result.str && !body.data.redraft) {
		await saveScreening(result);
		return json({ str: result.str, suspicion: result.suspicion ?? null });
	}
	const str = await draftStr(result);
	await saveScreening({ ...result, str });
	return json({ str, suspicion: result.suspicion ?? null });
};
