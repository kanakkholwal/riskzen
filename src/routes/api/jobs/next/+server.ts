import { json } from '@sveltejs/kit';
import { runNext } from '#lib/server/jobs.ts';
import type { RequestHandler } from './$types';

/** Claims and screens one job. `{ idle: true }` when the queue is empty. */
export const POST: RequestHandler = async () => {
	const done = await runNext();
	return json(done ?? { idle: true });
};
