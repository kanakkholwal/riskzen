import { eq } from 'drizzle-orm';
import { corroborate, declaredEmployer } from '#lib/screening/corroboration.ts';
import { decideHit } from '#lib/screening/decide.ts';
import { detectLivePep } from '#lib/screening/pep.ts';
import { RULES } from '#lib/screening/rules.ts';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import { getDb, schema } from '../db/index.ts';
import { findHits } from './candidates.ts';
import { screenMedia } from './media.ts';
import { resolveCustomer } from './resolve.ts';

/**
 * Full pipeline for one customer: list match, resolve, decide, PEP, adverse media.
 * Decision (product): person lookup only runs on a name hit or a profile URL (5 RPM). Adverse media runs for
 * everyone, because lists miss people like fugitives who were never designated.
 */
export async function screenCustomer(customer: Customer): Promise<ScreeningResult> {
	const hits = await findHits(customer.name);
	const legacy = hits.filter((h) => h.legacyAlert);

	const isPerson = customer.type === 'person';
	const resolved =
		isPerson && (legacy.length || customer.profileUrl) ? await resolveCustomer(customer) : null;
	// A profile that contradicts the employer the customer declared is probably someone else: shown, never evidence.
	const untrusted = declaredEmployer(customer, resolved) === 'disagrees';
	const profile =
		resolved && untrusted
			? { ...resolved, confidence: Math.min(resolved.confidence, RULES.unverifiedProfileConfidence) }
			: resolved;
	const decisions = legacy.map((hit) => decideHit(customer, profile, hit));
	const livePep = detectLivePep(profile);
	const commonName = legacy.length >= 3 || (profile?.namesakes ?? 0) > 5;
	const media = await screenMedia(customer, profile, commonName);

	const adverse = media.some((m) => m.adverse);
	const overall: ScreeningResult['overall'] =
		adverse || livePep || decisions.some((d) => d.verdict === 'escalate')
			? 'escalate'
			: decisions.some((d) => d.verdict === 'insufficient_evidence')
				? 'insufficient_evidence'
				: decisions.length
					? 'likely_false_positive'
					: 'clear';

	const result: ScreeningResult = {
		customer,
		hits,
		profile,
		decisions,
		media,
		livePep,
		overall,
		legacyAlerts: legacy.length,
		corroboration: corroborate(customer, profile, media),
		screenedAt: new Date().toISOString()
	};
	// A re-screen keeps the analyst's suspicion call.
	const [previous] = await getDb()
		.select({ result: schema.screenings.result })
		.from(schema.screenings)
		.where(eq(schema.screenings.id, customer.id))
		.limit(1);
	const prev = previous?.result as ScreeningResult | undefined;
	if (prev?.suspicion) result.suspicion = prev.suspicion;
	await saveScreening(result);
	return result;
}

export async function saveScreening(result: ScreeningResult) {
	const { customer } = result;
	await getDb()
		.insert(schema.screenings)
		.values({ id: customer.id, customer, result, createdAt: new Date() })
		.onConflictDoUpdate({ target: schema.screenings.id, set: { customer, result, createdAt: new Date() } });
}
