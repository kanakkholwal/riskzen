import type { Corroboration, Customer, MediaFinding, ResolvedProfile } from '#lib/types.ts';

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Does the customer's declared employer match the profile's current one? */
export function declaredEmployer(
	customer: Customer,
	profile: ResolvedProfile | null
): Corroboration['declaredEmployer'] {
	// KYB rosters come from Crustdata itself, so their employer is not an independent declaration.
	if (!customer.employer || !profile || customer.id.startsWith('KYB-')) return 'not_declared';
	const declared = squash(customer.employer);
	const current = profile.roles.filter((r) => r.current).map((r) => squash(r.company));
	return current.some((c) => c.length > 2 && (c.includes(declared) || declared.includes(c)))
		? 'agrees'
		: 'disagrees';
}

/**
 * Evidence about the profile from outside Crustdata. Decision (product): a profile that contradicts what the
 * customer declared is never used to discount a match; press confirmation is shown, not required.
 */
export function corroborate(
	customer: Customer,
	profile: ResolvedProfile | null,
	media: MediaFinding[]
): Corroboration {
	const press = new Map<string, string>();
	for (const m of media) {
		if (profile && m.source !== 'social' && m.identity === 'confirmed' && !press.has(m.domain))
			press.set(m.domain, m.url);
	}
	return {
		declaredEmployer: declaredEmployer(customer, profile),
		press: [...press].map(([domain, url]) => ({ domain, url }))
	};
}
