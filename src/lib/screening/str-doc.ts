import type { ScreeningResult } from '#lib/types.ts';
import { assessRisk, RATING_LABEL } from './risk.ts';
import { listEntryUrl } from './sources.ts';

/**
 * The memo is offered for a prohibited customer, or once an analyst marks the case suspicious.
 * Decision (product): high risk alone is an EDD trigger, not suspicion, so it never unlocks the memo.
 */
export function memoEligible(r: ScreeningResult): boolean {
	return assessRisk(r).rating === 'prohibited' || Boolean(r.suspicion);
}

/** Numbered evidence the narrative cites as [n]; the same list prints under the memo. */
export function strEvidence(r: ScreeningResult) {
	const open = r.decisions.filter((d) => d.verdict !== 'likely_false_positive');
	return [
		...open.map((d) => ({
			kind: 'list match',
			text: `${d.hit.entity.name} on ${d.hit.entity.datasets.slice(0, 2).join('; ')} (${d.hit.entity.kind}), name score ${d.hit.nameScore.toFixed(2)}: ${d.reasons.join(' ')}`,
			url: listEntryUrl(d.hit.entity) as string | null
		})),
		...(r.livePep
			? [
					{
						kind: 'PEP',
						text: `${r.livePep.title}, ${r.livePep.employer} (career data)`,
						url: r.profile?.profileUrl ?? null
					}
				]
			: []),
		...r.media
			.filter((m) => m.adverse || m.weight >= 0.15)
			.map((m) => ({
				kind: 'media',
				text: `${m.title} (${m.domain}; ${m.category.replaceAll('_', ' ')}, ${m.subjectRole}, ${m.legalStage.replaceAll('_', ' ')}): "${m.quote || m.snippet}"`,
				url: m.url
			}))
	];
}

/**
 * Internal escalation memo for the Principal Officer, who decides whether to file an STR with FIU-IND.
 * Not an STR: those are filed on FINnet 2.0 in prescribed, transaction-based formats.
 */
export function strMarkdown(r: ScreeningResult): string {
	const c = r.customer;
	const risk = assessRisk(r);
	const evidence = strEvidence(r);
	const draft = r.str;
	return [
		`# Escalation memo for the Principal Officer: ${c.name}`,
		'',
		'**Purpose:** help the Principal Officer decide whether to file a Suspicious Transaction Report with FIU-IND. This memo is not an STR.',
		'',
		'## Subject',
		`- ${c.type === 'company' ? 'Legal entity' : 'Individual'}: ${c.name} (${c.id})`,
		...(c.dob ? [`- Date of birth: ${c.dob}`] : []),
		...(c.country ? [`- Country: ${c.country}`] : []),
		...(c.employer ? [`- Employer or company: ${c.employer}${c.title ? `, ${c.title}` : ''}`] : []),
		...(r.profile?.profileUrl ? [`- Public profile: ${r.profile.profileUrl}`] : []),
		'',
		'## Why it was escalated',
		`- Customer Risk Rating (CRR): **${RATING_LABEL[risk.rating]}**. ${risk.action}`,
		...risk.factors.map((f) => `- ${f.factor}: ${f.detail}`),
		...(r.suspicion
			? [`- Marked suspicious by an analyst on ${new Date(r.suspicion.markedAt).toUTCString()}`]
			: []),
		'',
		'## Possible grounds of suspicion (draft)',
		draft?.groundsOfSuspicion ?? '_Not drafted yet._',
		'',
		'## Red flags',
		...(draft?.redFlags.length ? draft.redFlags.map((f) => `- ${f}`) : ['- _Not drafted yet._']),
		'',
		'## Evidence',
		...evidence.map((e, i) => `${i + 1}. ${e.kind}: ${e.text}${e.url ? ` ${e.url}` : ''}`),
		'',
		'## Principal Officer decision',
		'- [ ] File STR with FIU-IND (FINnet 2.0)   - [ ] Do not file, reason recorded   - [ ] Request more information',
		...(draft
			? [
					'',
					`_Grounds drafted ${new Date(draft.draftedAt).toUTCString()} by MiniMax from the evidence above; verify every citation._`
				]
			: [])
	].join('\n');
}
