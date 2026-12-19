import { error, json } from '@sveltejs/kit';
import { screenCustomer } from '#lib/server/screening/screen.ts';
import { customerSchema } from '#lib/types.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const parsed = customerSchema.safeParse(await request.json());
	if (!parsed.success) error(400, parsed.error.issues.map((i) => i.message).join('; '));
	return json(await screenCustomer(parsed.data));
};
