import type { ScreeningResult } from '#lib/types.ts';
import { listEntryUrl } from './sources.ts';

/** Customer-level outcome. */
export const VERDICT_LABEL = {
	escalate: 'Escalate',
	likely_false_positive: 'False positive',
	insufficient_evidence: 'Needs info',
	clear: 'No match'
} as const;

/** Outcome of one list hit. */
export const HIT_LABEL = {
	escalate: 'Potential match',
	likely_false_positive: 'Discounted',
	insufficient_evidence: 'Insufficient data'
} as const;

/** Audit-ready disposition memo (markdown) built only from collected evidence. */
export function dispositionMemo(r: ScreeningResult): string {
	const c = r.customer;
	const cleared = r.decisions.filter((d) => d.verdict === 'likely_false_positive');
	const open = r.decisions.filter((d) => d.verdict !== 'likely_false_positive');
	const adverse = r.media.filter((m) => m.adverse);
	const lines = [
		`# Alert disposition note: ${c.name} (${c.id})`,
		'',
		`- Screened: ${new Date(r.screenedAt).toUTCString()}`,
		`- Subject: ${c.type}${c.country ? `, ${c.country}` : ''}${c.employer ? `, ${c.employer}` : ''}${c.dob ? `, DOB ${c.dob}` : ''}`,
		`- Recommendation: **${VERDICT_LABEL[r.overall]}**`,
		`- Potential matches: ${r.legacyAlerts}; discounted as false positives with evidence: ${cleared.length}; open: ${open.length}`,
		''
	];

	lines.push('## Identity resolution', '');
	if (r.profile) {
		const p = r.profile;
		const job = p.roles.find((x) => x.current);
		lines.push(
			`- Resolved via Crustdata (${p.method}, confidence ${p.confidence}): ${p.name}, ${job ? `${job.title ?? 'role'} at ${job.company}, ` : ''}${p.location.raw ?? 'location unknown'}`,
			`- Birth year: ${p.inferredBirthYear ? `~${p.inferredBirthYear} from education` : 'no estimate'}${p.latestBirthYear ? `, no later than ${p.latestBirthYear} from career` : ''}`,
			`- Source: ${p.profileUrl ?? 'n/a'}`,
			''
		);
	} else {
		lines.push('- No confident public profile; decisions rely on the customer record only.', '');
	}

	if (r.livePep) {
		lines.push(
			'## Politically exposed person (live)',
			'',
			`- ${r.livePep.title}, ${r.livePep.employer}${r.livePep.current ? ' (current)' : ''}`,
			''
		);
	}

	if (r.decisions.length) {
		lines.push('## List hits', '');
		for (const d of r.decisions) {
			const e = d.hit.entity;
			lines.push(
				`- **${HIT_LABEL[d.verdict]}** [${e.name}](${listEntryUrl(e)}) (${e.kind}, ${e.datasets.slice(0, 2).join('; ')}), name score ${d.hit.nameScore.toFixed(2)}: ${d.reasons.join('; ')}`
			);
		}
		lines.push('');
	}

	lines.push('## Adverse media', '');
	if (adverse.length) {
		for (const m of adverse) {
			lines.push(
				`- ${m.category.replaceAll('_', ' ')}, ${m.subjectRole}, ${m.legalStage.replaceAll('_', ' ')} (${m.domain}, weight ${m.weight}, ${m.corroboration} sources): "${m.quote || m.title}" ${m.url}`
			);
		}
	} else {
		lines.push(`- None above threshold (${r.media.length} items reviewed).`);
	}
	lines.push('', '---', 'Prepared by RiskZen. Analyst sign-off: pending.');
	return lines.join('\n');
}

/** The counts shown on the list and the case page; one source so they never disagree. */
export function resultCounts(r: ScreeningResult) {
	const ruledOut = r.decisions.filter((d) => d.verdict === 'likely_false_positive').length;
	return {
		alerts: r.legacyAlerts,
		ruledOut,
		open: r.decisions.length - ruledOut,
		adverseMedia: r.media.filter((m) => m.adverse).length
	};
}

/** The single most important reason for a customer's result, for one-line table cells. */
export function whyLine(r: ScreeningResult): string {
	const open = r.decisions.filter((d) => d.verdict !== 'likely_false_positive');
	const sanction = open.find((d) => d.hit.entity.kind === 'sanction');
	const media = [...r.media].filter((m) => m.adverse).sort((a, b) => b.weight - a.weight)[0];
	if (sanction) return `Open sanctions match: ${sanction.hit.entity.name}`;
	if (r.livePep) return `Live PEP: ${r.livePep.title}`;
	if (media)
		return `Adverse media: ${media.category.replaceAll('_', ' ')}, ${media.legalStage.replaceAll('_', ' ')} (${media.domain})`;
	if (open.length)
		return `${open.length} list ${open.length === 1 ? 'match' : 'matches'} not ruled out: ${open[0].reasons[0] ?? ''}`;
	if (r.decisions.length) return `All ${r.decisions.length} potential matches discounted with evidence`;
	return 'No list match and no adverse media';
}
