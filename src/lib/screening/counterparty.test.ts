import { describe, expect, it } from 'vitest';
import type { HitDecision, ScreeningResult } from '#lib/types.ts';
import { counterpartyDecision } from './counterparty.ts';

const result = (over: Partial<ScreeningResult>): ScreeningResult => ({
	customer: { id: 'x', type: 'person', name: 'A Person', title: 'CEO', country: 'IN' },
	hits: [],
	profile: null,
	decisions: [],
	media: [],
	livePep: null,
	overall: 'clear',
	legacyAlerts: 0,
	screenedAt: '2026-12-19T00:00:00Z',
	...over
});
const decision = (kind: 'sanction' | 'pep', verdict: HitDecision['verdict']) =>
	({
		verdict,
		hit: { entity: { kind, id: 'e1', name: 'E', datasets: ['UN'], countries: ['in'] }, nameScore: 0.97 },
		evidence: []
	}) as unknown as HitDecision;

describe('counterpartyDecision', () => {
	it('proceeds when everyone is clear or ruled out', () => {
		expect(counterpartyDecision([result({}), result({ overall: 'likely_false_positive' })]).decision).toBe(
			'proceed'
		);
	});

	it('holds on a live PEP officer', () => {
		const r = result({
			overall: 'escalate',
			livePep: { title: 'MP', employer: 'Parliament', since: null, current: true }
		});
		expect(counterpartyDecision([r]).decision).toBe('hold');
	});

	it('blocks on an open sanctions match, even when a PEP also holds', () => {
		const pep = result({ overall: 'escalate', decisions: [decision('pep', 'escalate')] });
		const sanctioned = result({ overall: 'escalate', decisions: [decision('sanction', 'escalate')] });
		expect(counterpartyDecision([pep, sanctioned]).decision).toBe('block');
	});

	it('does not block on a sanctions match that was ruled out', () => {
		const r = result({
			overall: 'likely_false_positive',
			decisions: [decision('sanction', 'likely_false_positive')]
		});
		expect(counterpartyDecision([r]).decision).toBe('proceed');
	});
});

describe('name-only sanctions matches', () => {
	it('holds instead of blocking when no identifier corroborates the name (Arif Khan, Razorpay)', () => {
		const r = result({
			customer: { id: 'x', type: 'person', name: 'Arif Khan', title: 'CIO', country: 'IN' },
			overall: 'escalate',
			decisions: [
				{
					verdict: 'escalate',
					evidence: [],
					hit: {
						entity: {
							kind: 'sanction',
							id: 'pk1',
							name: 'Arif Khan',
							datasets: ['PK NACTA'],
							countries: ['pk']
						},
						nameScore: 1
					}
				} as unknown as HitDecision
			]
		});
		expect(counterpartyDecision([r]).decision).toBe('hold');
	});
});
