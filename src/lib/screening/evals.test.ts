import { describe, expect, it } from 'vitest';
import type { HitDecision, ScreeningResult } from '#lib/types.ts';
import { checkCase } from './evals.ts';

const result = (decisions: HitDecision[]) =>
	({
		decisions,
		hits: [],
		media: [],
		overall: 'escalate',
		legacyAlerts: decisions.length
	}) as unknown as ScreeningResult;
const d = (id: string, verdict: HitDecision['verdict']) =>
	({ verdict, hit: { entity: { id, name: id } } }) as unknown as HitDecision;

describe('checkCase', () => {
	it('fails a true match that was ruled out, marked critical', () => {
		const [c] = checkCase(result([d('real', 'likely_false_positive')]), { trueMatches: ['real'] });
		expect(c.pass).toBe(false);
		expect(c.critical).toBe(true);
	});

	it('fails a labelled namesake left open (the Vijay Sharma error)', () => {
		const [c] = checkCase(result([d('Q123783957', 'escalate')]), { falseMatches: ['Q123783957'] });
		expect(c.pass).toBe(false);
		expect(c.namesake).toBe(true);
	});
});
