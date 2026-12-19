import { LEGACY_THRESHOLD, nameScore } from '#lib/matching/normalise.ts';
import type { ScreeningResult } from '#lib/types.ts';

export interface EvalExpect {
	overall?: ScreeningResult['overall'];
	listKind?: 'sanction' | 'pep';
	adverseMedia?: boolean;
	minCleared?: number;
	maxCleared?: number;
	minAlerts?: number;
	maxOpen?: number;
	/** List entity ids of the real person; each must stay open, whatever else happens. */
	trueMatches?: string[];
	/** List entity ids of namesakes that the evidence on file must rule out (classification errors seen in use). */
	falseMatches?: string[];
	note?: string;
	labelled?: 'before' | 'revised';
	revisedReason?: string;
}

export interface Check {
	label: string;
	pass: boolean;
	critical?: boolean;
	/** Labelled namesake that must be ruled out. */
	namesake?: boolean;
}

/** Checks for one case against its latest screening. True-match checks are critical: a miss is a false negative. */
export function checkCase(r: ScreeningResult, e: EvalExpect): Check[] {
	const ruledOut = r.decisions.filter((d) => d.verdict === 'likely_false_positive').length;
	const open = r.decisions.length - ruledOut;
	const checks: (Check | false | undefined)[] = [
		e.overall && { label: `result is ${e.overall}`, pass: r.overall === e.overall },
		e.listKind && {
			label: `${e.listKind} list hit`,
			pass: r.hits.some((h) => h.legacyAlert && h.entity.kind === e.listKind)
		},
		e.adverseMedia !== undefined && {
			label: e.adverseMedia ? 'adverse media found' : 'no adverse media',
			pass: r.media.some((m) => m.adverse) === e.adverseMedia
		},
		e.minCleared !== undefined && { label: `≥ ${e.minCleared} ruled out`, pass: ruledOut >= e.minCleared },
		e.maxCleared !== undefined && { label: `≤ ${e.maxCleared} ruled out`, pass: ruledOut <= e.maxCleared },
		e.minAlerts !== undefined && { label: `≥ ${e.minAlerts} alerts`, pass: r.legacyAlerts >= e.minAlerts },
		e.maxOpen !== undefined && { label: `≤ ${e.maxOpen} open`, pass: open <= e.maxOpen },
		...(e.trueMatches ?? []).map((id) => {
			const d = r.decisions.find((x) => x.hit.entity.id === id);
			return {
				label: `true match ${d?.hit.entity.name ?? id} kept open`,
				pass: Boolean(d && d.verdict !== 'likely_false_positive'),
				critical: true
			};
		}),
		...(e.falseMatches ?? []).map((id) => {
			const d = r.decisions.find((x) => x.hit.entity.id === id);
			return {
				label: `namesake ${d?.hit.entity.name ?? id} ruled out`,
				pass: Boolean(d && d.verdict === 'likely_false_positive'),
				namesake: true
			};
		})
	];
	return checks.filter((c): c is Check => Boolean(c));
}

export interface MatcherCase {
	customer: string;
	list: string;
	alert: boolean;
	why: string;
}

export function checkMatcher(c: MatcherCase) {
	const score = nameScore(c.customer, c.list);
	return { ...c, score, pass: score >= LEGACY_THRESHOLD === c.alert };
}
