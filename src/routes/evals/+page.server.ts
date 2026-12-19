import { inArray } from 'drizzle-orm';
import { checkCase, checkMatcher, type EvalExpect, type MatcherCase } from '#lib/screening/evals.ts';
import { getDb, schema } from '#lib/server/db/index.ts';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import cases from '../../../data/evals/cases.json';
import matcherCases from '../../../data/evals/matcher.json';
import type { PageServerLoad } from './$types';

/** Scores the labelled set against saved screenings (nothing re-screened) and runs the matcher set live. */
export const load: PageServerLoad = async () => {
	const evalCases = cases as { customer: Customer; expect: EvalExpect }[];
	const saved = await getDb()
		.select()
		.from(schema.screenings)
		.where(
			inArray(
				schema.screenings.id,
				evalCases.map((c) => c.customer.id)
			)
		);
	const byId = new Map(saved.map((s) => [s.id, s.result as ScreeningResult]));

	const rows = evalCases.map(({ customer, expect }) => {
		const result = byId.get(customer.id) ?? null;
		return { customer, expect, result, checks: result ? checkCase(result, expect) : [] };
	});
	const critical = rows.flatMap((r) => r.checks.filter((c) => c.critical));
	const labelledNamesakes = rows.flatMap((r) => r.checks.filter((c) => c.namesake));
	const ruledOut = rows.flatMap((r) =>
		(r.result?.decisions ?? []).filter(
			(d) => d.verdict === 'likely_false_positive' && !(r.expect.trueMatches ?? []).includes(d.hit.entity.id)
		)
	);
	const namesakes = rows.flatMap((r) =>
		(r.result?.decisions ?? []).filter((d) => !(r.expect.trueMatches ?? []).includes(d.hit.entity.id))
	);
	const matcher = (matcherCases as MatcherCase[]).map(checkMatcher);

	return {
		rows,
		matcher,
		metrics: {
			trueMatchesKept: { pass: critical.filter((c) => c.pass).length, total: critical.length },
			labelledNamesakes: {
				pass: labelledNamesakes.filter((c) => c.pass).length,
				total: labelledNamesakes.length
			},
			namesakesRuledOut: { pass: ruledOut.length, total: namesakes.length },
			matcher: { pass: matcher.filter((m) => m.pass).length, total: matcher.length },
			cases: {
				pass: rows.filter((r) => r.result && r.checks.every((c) => c.pass)).length,
				total: rows.filter((r) => r.result).length
			}
		}
	};
};
