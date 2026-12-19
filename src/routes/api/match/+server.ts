import { error, json } from '@sveltejs/kit';
import { findHits } from '#lib/server/screening/candidates.ts';
import type { RequestHandler } from './$types';

/** List matching only: no Crustdata or LLM calls. */
export const GET: RequestHandler = async ({ url }) => {
	const name = url.searchParams.get('name');
	if (!name) error(400, 'name is required');
	const hits = await findHits(name);
	return json({
		name,
		legacyAlerts: hits.filter((h) => h.legacyAlert).length,
		hits: hits.map((h) => ({
			score: Number(h.nameScore.toFixed(3)),
			alias: h.matchedAlias,
			name: h.entity.name,
			schema: h.entity.schema,
			kind: h.entity.kind,
			birthDates: h.entity.birthDates,
			countries: h.entity.countries
		}))
	});
};
