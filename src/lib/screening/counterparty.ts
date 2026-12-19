import { toIso2 } from '#lib/matching/countries.ts';
import type { HitDecision, ScreeningResult } from '#lib/types.ts';
import { listEntryUrl, type SourceLink } from './sources.ts';

export type CounterpartyDecision = 'proceed' | 'hold' | 'block';

export interface DecisionReason {
	text: string;
	/** Screening id of the person or company the reason is about, for a link to its case. */
	caseId: string | null;
	source: SourceLink | null;
}

import { RULES } from './rules.ts';

const BLOCK_SCORE = RULES.blockNameScore;

/**
 * A confirmed-grade sanctions match: open, near-exact name, and at least one corroborating identifier (birth year
 * agrees or a shared country). Decision (product): a name alone is a potential match for review, never a block.
 */
export function isStrongSanctionMatch(r: ScreeningResult, d: HitDecision): boolean {
	if (
		d.verdict === 'likely_false_positive' ||
		d.hit.entity.kind !== 'sanction' ||
		d.hit.nameScore < BLOCK_SCORE
	) {
		return false;
	}
	const home = [r.customer.country, r.profile?.location.country].map(toIso2).filter(Boolean);
	const sharedCountry = home.some((c) => d.hit.entity.countries.includes(c as string));
	const birthAgrees = d.evidence.some((e) => e.kind === 'support' && e.field === 'birth year');
	return sharedCountry || birthAgrees;
}

/** Agent-facing decision for paying or contracting a company, with a source for every reason. */
export function counterpartyDecision(results: ScreeningResult[]): {
	decision: CounterpartyDecision;
	reasons: DecisionReason[];
} {
	const reasons: DecisionReason[] = [];
	let decision: CounterpartyDecision = 'proceed';
	const raise = (to: CounterpartyDecision) => {
		if (to === 'block' || (to === 'hold' && decision === 'proceed')) decision = to;
	};

	for (const r of results) {
		const who =
			r.customer.type === 'company'
				? `Company ${r.customer.name}`
				: `${r.customer.name} (${r.customer.title ?? 'officer'})`;
		const caseId = r.customer.id;
		const openSanctions = r.decisions.filter(
			(d) => d.verdict !== 'likely_false_positive' && d.hit.entity.kind === 'sanction'
		);
		for (const d of openSanctions) {
			const strong = isStrongSanctionMatch(r, d);
			raise(strong ? 'block' : 'hold');
			reasons.push({
				text: `${who}: ${strong ? 'open' : 'possible (name only, no corroborating identifier)'} sanctions match to ${d.hit.entity.name} (${d.hit.entity.datasets[0] ?? 'sanctions list'}, name score ${d.hit.nameScore.toFixed(2)})`,
				caseId,
				source: { label: 'OpenSanctions entry', url: listEntryUrl(d.hit.entity) }
			});
		}
		if (r.livePep) {
			raise('hold');
			reasons.push({
				text: `${who}: politically exposed (${r.livePep.title}, ${r.livePep.employer})`,
				caseId,
				source: r.profile?.profileUrl ? { label: 'Career profile', url: r.profile.profileUrl } : null
			});
		}
		const openPep = r.decisions.find(
			(d) => d.verdict !== 'likely_false_positive' && d.hit.entity.kind === 'pep'
		);
		if (openPep && !r.livePep) {
			raise('hold');
			reasons.push({
				text: `${who}: PEP list match to ${openPep.hit.entity.name} not ruled out`,
				caseId,
				source: { label: 'OpenSanctions entry', url: listEntryUrl(openPep.hit.entity) }
			});
		}
		const media = r.media.filter((m) => m.adverse).sort((a, b) => b.weight - a.weight)[0];
		if (media) {
			raise('hold');
			reasons.push({
				text: `${who}: ${media.category.replaceAll('_', ' ')} reporting (${media.legalStage.replaceAll('_', ' ')}), ${media.corroboration} sources`,
				caseId,
				source: { label: media.domain, url: media.url }
			});
		}
		if (r.overall === 'insufficient_evidence') {
			raise('hold');
			reasons.push({
				text: `${who}: list match could not be ruled out with evidence on file`,
				caseId,
				source: null
			});
		}
	}
	if (decision === 'proceed') {
		reasons.push({
			text: 'No open list matches, live PEPs or corroborated adverse media among the company, its directors and KMP',
			caseId: null,
			source: null
		});
	}
	return { decision, reasons };
}
