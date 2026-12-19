import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '#lib/server/db/index.ts';
import type { ScreeningResult } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const [row] = await getDb()
		.select()
		.from(schema.screenings)
		.where(eq(schema.screenings.id, params.id))
		.limit(1);
	if (!row) error(404, `No screening for ${params.id}`);
	return { result: row.result as ScreeningResult };
};
