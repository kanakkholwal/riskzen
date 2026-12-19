import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { normaliseDomain, runKyb } from '#lib/server/screening/kyb.ts';
import type { RequestHandler } from './$types';

const input = z.object({
	domain: z.string().min(3),
	amount: z.number().positive().optional(),
	currency: z.string().length(3).optional(),
	purpose: z.string().max(200).optional()
});

/**
 * Agent rail: call before paying or contracting a company. Returns proceed, hold or block with reasons.
 * Cold calls wait on Crustdata rate limits (minutes); repeat calls are served from cache.
 */
export const POST: RequestHandler = async ({ request, url }) => {
	const body = input.safeParse(await request.json());
	if (!body.success) error(400, body.error.issues.map((i) => i.message).join('; '));
	const run = await runKyb(body.data.domain);
	if (!run) error(404, `No company found for ${body.data.domain}`);
	return json({
		decision: run.decision,
		reasons: run.reasons.map((r) => r.text),
		evidence: run.reasons.map((r) => ({
			reason: r.text,
			source: r.source?.url ?? null,
			case: r.caseId ? new URL(`/case/${encodeURIComponent(r.caseId)}`, url).toString() : null
		})),
		unverifiedOfficers: run.company.unverified,
		company: {
			name: run.company.name,
			domain: run.company.domain,
			peopleScreened: run.company.people.length
		},
		request: { amount: body.data.amount, currency: body.data.currency, purpose: body.data.purpose },
		caseUrl: new URL(`/kyb/${normaliseDomain(body.data.domain)}`, url).toString(),
		checkedAt: new Date().toISOString()
	});
};
