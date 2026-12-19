import { toIso2 } from '#lib/matching/countries.ts';
import type { ScreeningResult } from '#lib/types.ts';
import { isStrongSanctionMatch } from './counterparty.ts';
import { FATF_LISTS, listEntryUrl, type SourceLink } from './sources.ts';

export type RiskRating = 'low' | 'medium' | 'high' | 'prohibited';
export interface RiskFactor {
	level: Exclude<RiskRating, 'low'>;
	factor: string;
	detail: string;
	source: SourceLink | null;
}
export interface RiskAssessment {
	rating: RiskRating;
	factors: RiskFactor[];
	action: string;
	edd: string[];
	reviewEvery: string | null;
}

// FATF public statements of 30 October 2026 (fatf-gafi.org "Black and grey lists"). Update after each plenary.
const FATF_CALL_FOR_ACTION = new Set(['kp', 'ir', 'mm']);
const FATF_INCREASED_MONITORING = new Set([
	'ao',
	'bo',
	'ba',
	'cm',
	'ht',
	'iq',
	'ke',
	'kw',
	'la',
	'lb',
	'np',
	'pg',
	'ss',
	'sy',
	've',
	'vn',
	'vg',
	'ye'
]);

const RANK: Record<RiskRating, number> = { low: 0, medium: 1, high: 2, prohibited: 3 };

export const RATING_LABEL: Record<RiskRating, string> = {
	low: 'Low',
	medium: 'Medium',
	high: 'High',
	prohibited: 'Prohibited'
};

const ACTION: Record<RiskRating, string> = {
	prohibited: 'Do not onboard or transact. Freeze per sanctions obligations and report to FIU-IND.',
	high: 'Enhanced due diligence and senior management approval before onboarding.',
	medium: 'Standard CDD plus analyst review of the flagged factors.',
	low: 'Standard CDD.'
};

// RBI KYC Master Direction periodic updation: high every 2 years, medium every 8, low every 10.
const REVIEW: Record<RiskRating, string | null> = {
	prohibited: null,
	high: '2 years',
	medium: '8 years',
	low: '10 years'
};

/** Customer risk rating (CRR) from screening evidence. The highest factor sets the rating; every factor is shown. */
export function assessRisk(r: ScreeningResult): RiskAssessment {
	const factors: RiskFactor[] = [];
	const open = r.decisions.filter((d) => d.verdict !== 'likely_false_positive');

	const profileLink = r.profile?.profileUrl
		? { label: 'Crustdata profile', url: r.profile.profileUrl }
		: null;

	for (const d of open.filter((x) => x.hit.entity.kind === 'sanction')) {
		// Same bar as the counterparty block: only a near-exact open match is prohibited.
		const strong = isStrongSanctionMatch(r, d);
		factors.push({
			level: strong ? 'prohibited' : 'high',
			factor: 'Sanctions',
			detail: `${strong ? 'Open' : 'Possible (name only)'} match to ${d.hit.entity.name} (${d.hit.entity.datasets.slice(0, 2).join('; ')})`,
			source: { label: 'OpenSanctions entry', url: listEntryUrl(d.hit.entity) }
		});
	}

	const pepHits = open.filter((x) => x.hit.entity.kind === 'pep');
	if (r.livePep) {
		factors.push({
			level: 'high',
			factor: 'PEP',
			detail: `${r.livePep.title}, ${r.livePep.employer} (from current career data)`,
			source: profileLink
		});
	} else if (pepHits.length) {
		factors.push({
			level: 'high',
			factor: 'PEP',
			detail: `Open match to ${pepHits[0].hit.entity.name} on a PEP list`,
			source: { label: 'OpenSanctions entry', url: listEntryUrl(pepHits[0].hit.entity) }
		});
	}

	const byWeight = [...r.media].sort((a, b) => b.weight - a.weight);
	const adverse = byWeight.filter((m) => m.adverse);
	const weak = byWeight.filter((m) => !m.adverse && m.weight >= 0.15);
	if (adverse.length) {
		const cats = [...new Set(adverse.map((m) => m.category.replaceAll('_', ' ')))].join(', ');
		factors.push({
			level: 'high',
			factor: 'Adverse media',
			detail: `${adverse.length} corroborated reports: ${cats}`,
			source: { label: adverse[0].domain, url: adverse[0].url }
		});
	} else if (weak.length) {
		factors.push({
			level: 'medium',
			factor: 'Adverse media',
			detail: `${weak.length} uncorroborated or settled reports`,
			source: { label: weak[0].domain, url: weak[0].url }
		});
	}

	const countries = new Set(
		[r.customer.country, r.profile?.location.country].map(toIso2).filter((c): c is string => Boolean(c))
	);
	for (const c of countries) {
		if (FATF_CALL_FOR_ACTION.has(c)) {
			factors.push({
				level: 'high',
				factor: 'Geography',
				detail: `${c.toUpperCase()} is on the FATF call-for-action list`,
				source: FATF_LISTS
			});
		} else if (FATF_INCREASED_MONITORING.has(c)) {
			factors.push({
				level: 'medium',
				factor: 'Geography',
				detail: `${c.toUpperCase()} is under FATF increased monitoring`,
				source: FATF_LISTS
			});
		}
	}

	if (r.overall === 'insufficient_evidence') {
		factors.push({
			level: 'medium',
			factor: 'Identity',
			detail: 'A list match could not be ruled out with evidence on file',
			source: null
		});
	}

	const rating = factors.reduce<RiskRating>((max, f) => (RANK[f.level] > RANK[max] ? f.level : max), 'low');
	const edd =
		rating === 'high'
			? [
					'Establish source of funds and source of wealth',
					'Senior management approval before onboarding',
					'Identify and verify beneficial owners',
					'Record purpose and intended nature of the relationship',
					'Enhanced ongoing transaction monitoring',
					...(factors.some((f) => f.factor === 'PEP') ? ['Screen family members and close associates'] : []),
					...(adverse.length ? ['Obtain and record the customer explanation of the reported matters'] : [])
				]
			: [];
	return { rating, factors, action: ACTION[rating], edd, reviewEvery: REVIEW[rating] };
}
