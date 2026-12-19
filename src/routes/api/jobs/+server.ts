import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { enqueue, pendingJobs } from '#lib/server/jobs.ts';
import { customerSchema } from '#lib/types.ts';
import type { RequestHandler } from './$types';

/** Pending and failed jobs, so any page can show progress and the runner can resume after a reload. */
export const GET: RequestHandler = async () => {
	const jobs = await pendingJobs();
	return json({
		jobs: jobs.map((j) => ({ id: j.id, status: j.status, error: j.error, customer: j.customer }))
	});
};

export const POST: RequestHandler = async ({ request }) => {
	const body = z
		.object({ customers: z.array(customerSchema).min(1).max(500) })
		.safeParse(await request.json());
	if (!body.success) error(400, body.error.issues.map((i) => i.message).join('; '));
	return json({ queued: await enqueue(body.data.customers) });
};
