import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { companyPeople } from '#lib/server/screening/kyb.ts';
import type { RequestHandler } from './$types';

/** Company plus executives to screen; the browser then screens each through /api/screen for live progress. */
export const POST: RequestHandler = async ({ request }) => {
	const body = z.object({ domain: z.string().min(3) }).safeParse(await request.json());
	if (!body.success) error(400, 'domain is required');
	const company = await companyPeople(body.data.domain);
	if (!company) error(404, `No company found for ${body.data.domain}`);
	return json(company);
};
