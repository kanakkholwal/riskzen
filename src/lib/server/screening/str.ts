import { z } from 'zod';
import { assessRisk } from '#lib/screening/risk.ts';
import { strEvidence } from '#lib/screening/str-doc.ts';
import type { ScreeningResult, StrDraft } from '#lib/types.ts';
import { generateObject } from '../llm.ts';

const SYSTEM = `You draft "possible grounds of suspicion" for an internal memo that helps a Principal Officer decide whether to file a Suspicious Transaction Report with FIU-IND.
Use only the facts provided. Cite evidence as [n] using the numbered list. Use neutral language
("is reported to", "is alleged to"); never state guilt that the evidence does not state, and never
infer a conviction from an investigation. 120 to 200 words, plain prose, no headings.
redFlags: 3 to 6 short phrases, each tied to cited evidence.`;

/** MiniMax writes the narrative from numbered evidence; everything else in the STR is deterministic. */
export async function draftStr(r: ScreeningResult): Promise<StrDraft> {
	const evidence = strEvidence(r).map((e, i) => ({ n: i + 1, ...e }));
	const risk = assessRisk(r);
	const out = await generateObject(
		'po-memo-v1',
		z.object({ groundsOfSuspicion: z.string(), redFlags: z.array(z.string()) }),
		SYSTEM,
		JSON.stringify({
			subject: r.customer,
			riskRating: risk.rating,
			riskFactors: risk.factors,
			evidence
		}),
		{ think: true }
	);
	return { ...out, draftedAt: new Date().toISOString() };
}
