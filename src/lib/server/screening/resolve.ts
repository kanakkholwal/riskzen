import { toCountryName } from '#lib/matching/countries.ts';
import { nameScore } from '#lib/matching/normalise.ts';
import { RULES } from '#lib/screening/rules.ts';
import type { Customer, ResolvedProfile, Role } from '#lib/types.ts';
import { enrichPeople, type PersonData, searchPeople } from '../crustdata.ts';

const MIN_NAME_SCORE = 0.9;
const year = (date: string | null | undefined) => (date ? new Date(date).getUTCFullYear() || null : null);

export function toProfile(
	p: PersonData,
	method: ResolvedProfile['method'],
	confidence: number,
	namesakes: number | null = null
): ResolvedProfile {
	const jobs = p.experience?.employment_details;
	const roles: Role[] = [
		...(jobs?.current ?? []).map((r) => ({ ...r, current: true })),
		...(jobs?.past ?? []).map((r) => ({ ...r, current: false }))
	].map((r) => ({
		company: r.name ?? 'Unknown',
		title: r.title ?? null,
		start: r.start_date ?? null,
		end: r.end_date ?? null,
		current: r.current
	}));
	const education = (p.education?.schools ?? []).map((s) => ({
		school: s.school ?? 'Unknown',
		startYear: s.start_year ?? null,
		endYear: s.end_year ?? null
	}));

	const eduStart = Math.min(...education.map((e) => e.startYear ?? Number.POSITIVE_INFINITY));
	const firstJob = Math.min(...roles.map((r) => year(r.start) ?? Number.POSITIVE_INFINITY));
	// Decision (product): only education start estimates age (entry at ~18). A first listed job is often not the
	// first job (senior profiles start at the top role), so jobs only bound the birth year from above.
	const inferredBirthYear = Number.isFinite(eduStart) ? eduStart - RULES.universityEntryAge : null;
	const earliest = Math.min(eduStart, firstJob);
	const latestBirthYear = Number.isFinite(earliest) ? earliest - RULES.minimumStartAge : null;

	return {
		personId: p.crustdata_person_id,
		name: p.basic_profile?.name ?? 'Unknown',
		headline: p.basic_profile?.headline ?? null,
		location: {
			raw: p.basic_profile?.location?.raw ?? null,
			country: p.basic_profile?.location?.country ?? null
		},
		roles,
		education,
		profileUrl: p.social_handles?.professional_network_identifier?.profile_url ?? null,
		method,
		confidence,
		inferredBirthYear,
		latestBirthYear,
		namesakes
	};
}

/** Who the customer actually is, or null when Crustdata has no confident match. */
export async function resolveCustomer(customer: Customer): Promise<ResolvedProfile | null> {
	if (customer.profileUrl) {
		const [row] = await enrichPeople([customer.profileUrl]);
		const match = row?.matches[0]?.person_data;
		return match ? toProfile(match, 'url', 1) : null;
	}

	const country = toCountryName(customer.country);
	const conditions = [
		{ field: 'basic_profile.name', type: '(.)', value: customer.name },
		...(country ? [{ field: 'basic_profile.location.country', type: '=', value: country }] : []),
		...(customer.employer
			? [
					{
						field: 'experience.employment_details.current.company_name',
						type: '(.)',
						value: customer.employer
					}
				]
			: [])
	];
	const { profiles, total_count } = await searchPeople({ op: 'and', conditions }, 5);

	const ranked = profiles
		.map((p) => ({ p, score: nameScore(customer.name, p.basic_profile?.name ?? '') }))
		.filter((r) => r.score >= MIN_NAME_SCORE)
		.sort((a, b) => b.score - a.score);
	if (!ranked.length) return null;

	// Several same-named people and no employer to tell them apart: lower confidence.
	const confidence =
		customer.employer || ranked.length === 1 ? ranked[0].score : ranked[0].score * RULES.ambiguityFactor;
	return toProfile(ranked[0].p, 'search', Number(confidence.toFixed(2)), total_count ?? null);
}
