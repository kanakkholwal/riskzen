import { desc, notLike } from 'drizzle-orm';
import { getDb, schema } from '#lib/server/db/index.ts';
import { pendingJobs } from '#lib/server/jobs.ts';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

/** Saved screenings, newest first, plus customers still queued, so a reload shows progress instead of losing it. */
export const load: PageServerLoad = async () => {
	const rows = await getDb()
		.select({ result: schema.screenings.result })
		.from(schema.screenings)
		.where(notLike(schema.screenings.id, 'KYB-%'))
		.orderBy(desc(schema.screenings.createdAt));
	const pending = (await pendingJobs())
		.filter((j) => !j.id.startsWith('KYB-'))
		.map((j) => j.customer as Customer);
	return { results: rows.map((r) => r.result as ScreeningResult), pending };
};
