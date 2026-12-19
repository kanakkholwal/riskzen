import { toIso2 } from '#lib/matching/countries.ts';
import { nameTokens } from '#lib/matching/normalise.ts';
import type { Customer, Evidence, HitDecision, ListHit, ResolvedProfile } from '#lib/types.ts';
import { detectLivePep } from './pep.ts';
import { RULES } from './rules.ts';

const yearOf = (date: string) => Number.parseInt(date.slice(0, 4), 10) || null;

function birthEvidence(label: string, year: number, listYears: number[], hardGap: number): Evidence | null {
	if (!listYears.length) return null;
	const gap = Math.min(...listYears.map((y) => Math.abs(y - year)));
	const listValue = listYears.join(', ');
	if (gap > hardGap) {
		return {
			kind: 'contradiction',
			hard: true,
			field: 'birth year',
			customerValue: `${year} (${label})`,
			listValue,
			note: `${gap} years apart`,
			source: null
		};
	}
	if (gap <= 2) {
		return {
			kind: 'support',
			hard: false,
			field: 'birth year',
			customerValue: `${year} (${label})`,
			listValue,
			note: 'Birth years agree',
			source: null
		};
	}
	return {
		kind: 'contradiction',
		hard: false,
		field: 'birth year',
		customerValue: `${year} (${label})`,
		listValue,
		note: `${gap} years apart, within estimate error`,
		source: null
	};
}

/**
 * Career data vs list birth years. Hard when the list person is too young for the career on file, or when the
 * list person would have started university 15+ years older than this customer did.
 */
function careerAgeEvidence(profile: ResolvedProfile, listYears: number[]): Evidence | null {
	const youngest = Math.max(...listYears);
	const oldest = Math.min(...listYears);
	const base = { field: 'birth year', listValue: listYears.join(', '), source: null };

	if (profile.latestBirthYear && youngest > profile.latestBirthYear + RULES.dobToleranceYears) {
		return {
			...base,
			kind: 'contradiction',
			hard: true,
			customerValue: `born by ${profile.latestBirthYear} (career on file)`,
			note: `List person would have been under 16 when this career started`
		};
	}
	const est = profile.inferredBirthYear;
	if (!est) return null;
	if (est - youngest >= RULES.educationGapYears) {
		return {
			...base,
			kind: 'contradiction',
			hard: true,
			customerValue: `~${est} (from education start)`,
			note: `List person would have started university at ${18 + est - youngest} or older`
		};
	}
	if (Math.abs(est - oldest) <= 3 || Math.abs(est - youngest) <= 3) {
		return {
			...base,
			kind: 'support',
			hard: false,
			customerValue: `~${est} (from education start)`,
			note: 'Birth years agree'
		};
	}
	return {
		...base,
		kind: 'contradiction',
		hard: false,
		customerValue: `~${est} (from education start)`,
		note: `${Math.abs(est - youngest)} years apart, within estimate error`
	};
}

/**
 * A PEP entry is a public office holder. A confidently resolved customer whose whole career on file is private
 * sector (10+ years, a current role, no public office anywhere) is a different person.
 * Decision (product): PEP entries only; sanctions entries are never cleared on career alone.
 */
function careerVsOffice(profile: ResolvedProfile, now = new Date()): Evidence | null {
	if (profile.confidence < RULES.careerRuleConfidence || detectLivePep(profile)) return null;
	const current = profile.roles.find((r) => r.current && r.start);
	const starts = profile.roles
		.map((r) => (r.start ? new Date(r.start).getUTCFullYear() : null))
		.filter((y): y is number => Boolean(y));
	if (!current || !starts.length) return null;
	const years = now.getUTCFullYear() - Math.min(...starts);
	if (years < RULES.careerRuleYears) return null;
	return {
		kind: 'contradiction',
		hard: true,
		field: 'career',
		customerValue: `${years} years in private roles, ${current.title ?? 'role'} at ${current.company} since ${current.start?.slice(0, 4)}`,
		listValue: 'Public office holder (PEP list)',
		note: 'No public office anywhere in the career on file',
		source: profile.profileUrl
	};
}

/**
 * Clear or escalate one list hit with evidence.
 * Decision (product): only a hard contradiction clears an alert; country never does (residence is not nationality).
 */
export function decideHit(customer: Customer, profile: ResolvedProfile | null, hit: ListHit): HitDecision {
	const { entity } = hit;
	const evidence: Evidence[] = [];
	const listYears = entity.birthDates.map(yearOf).filter((y): y is number => y !== null);

	const listIsPerson = entity.schema === 'Person';
	if (listIsPerson !== (customer.type === 'person')) {
		evidence.push({
			kind: 'contradiction',
			hard: true,
			field: 'entity type',
			customerValue: customer.type === 'person' ? 'Person' : 'Company',
			listValue: entity.schema,
			note: 'List entry and customer are different kinds of entity',
			source: null
		});
	}

	const dobYear = customer.dob ? yearOf(customer.dob) : null;
	if (dobYear) {
		const e = birthEvidence('customer DOB', dobYear, listYears, RULES.dobToleranceYears);
		if (e) evidence.push(e);
	}

	if (profile && profile.confidence >= RULES.evidenceConfidence && listYears.length) {
		const e = careerAgeEvidence(profile, listYears);
		if (e) evidence.push({ ...e, source: profile.profileUrl });
	}

	// Only when the entry has no birth date: politicians often leave office off their profile (Vijay Mallya).
	if (entity.kind === 'pep' && profile && !listYears.length) {
		const e = careerVsOffice(profile);
		if (e) evidence.push(e);
	}

	const missingMiddle = nameTokens(customer.name).filter(
		(t) => !nameTokens(hit.matchedAlias).some((u) => u.startsWith(t.slice(0, 3)))
	);
	if (missingMiddle.length && nameTokens(customer.name).length > nameTokens(hit.matchedAlias).length) {
		evidence.push({
			kind: 'contradiction',
			hard: false,
			field: 'full name',
			customerValue: customer.name,
			listValue: hit.matchedAlias,
			note: `"${missingMiddle.join(' ')}" is not in the list name`,
			source: null
		});
	}

	const homeCountry = toIso2(profile?.location.country) ?? toIso2(customer.country);
	if (homeCountry && entity.countries.length && !entity.countries.includes(homeCountry)) {
		evidence.push({
			kind: 'contradiction',
			hard: false,
			field: 'country',
			customerValue: homeCountry.toUpperCase(),
			listValue: entity.countries.join(', ').toUpperCase(),
			note: 'Different country; residence alone does not clear a match',
			source: profile?.profileUrl ?? null
		});
	}

	if (!profile && !dobYear) {
		evidence.push({
			kind: 'missing',
			hard: false,
			field: 'identity',
			customerValue: null,
			listValue: null,
			note: 'No public profile and no date of birth to compare',
			source: null
		});
	}

	const hard = evidence.filter((e) => e.kind === 'contradiction' && e.hard);
	const soft = evidence.filter((e) => e.kind === 'contradiction' && !e.hard);
	const support = evidence.filter((e) => e.kind === 'support');

	const verdict =
		hard.length && !support.length
			? 'likely_false_positive'
			: !profile && !dobYear
				? 'insufficient_evidence'
				: 'escalate';

	const gaps = [
		...(listYears.length ? [] : ['List entry has no birth date to compare']),
		...soft.map(
			(e) => `${e.field} differs (${e.customerValue} vs ${e.listValue}), which alone cannot rule it out`
		)
	];
	const reasons =
		verdict === 'likely_false_positive'
			? hard.map((e) => `${e.field}: ${e.customerValue} vs list ${e.listValue}. ${e.note}`)
			: verdict === 'insufficient_evidence'
				? ['No public profile and no date of birth on file, so nothing can rule this match out']
				: support.length
					? support.map((e) => `${e.field} agrees: ${e.customerValue} vs list ${e.listValue}`)
					: gaps.length
						? gaps
						: ['Name matches and nothing on file contradicts it'];

	return { hit, verdict, reasons, evidence };
}
