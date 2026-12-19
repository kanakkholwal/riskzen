import { describe, expect, it } from 'vitest';
import type { HitDecision, MediaFinding, ScreeningResult } from '#lib/types.ts';
import { assessRisk } from './risk.ts';

const base = (over: Partial<ScreeningResult> = {}): ScreeningResult => ({
	customer: { id: 'x', type: 'person', name: 'A', country: 'IN' },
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
const hit = (kind: 'sanction' | 'pep', verdict: HitDecision['verdict']) =>
	({
		verdict,
		hit: { entity: { kind, id: 'e1', name: 'X', datasets: ['UN'], countries: ['in'] }, nameScore: 0.97 },
		evidence: []
	}) as unknown as HitDecision;

describe('assessRisk', () => {
	it('rates a clean domestic customer low with a 10 year review', () => {
		const a = assessRisk(base());
		expect(a.rating).toBe('low');
		expect(a.reviewEvery).toBe('10 years');
	});

	it('prohibits an open sanctions match', () => {
		expect(assessRisk(base({ decisions: [hit('sanction', 'escalate')] })).rating).toBe('prohibited');
	});

	it('ignores a sanctions match that was ruled out', () => {
		expect(assessRisk(base({ decisions: [hit('sanction', 'likely_false_positive')] })).rating).toBe('low');
	});

	it('rates PEPs high with family and associate screening in EDD', () => {
		const a = assessRisk(
			base({ livePep: { title: 'MP', employer: 'Lok Sabha', since: null, current: true } })
		);
		expect(a.rating).toBe('high');
		expect(a.edd.join(' ')).toMatch(/close associates/);
	});

	it('uses FATF lists for geography', () => {
		expect(assessRisk(base({ customer: { id: 'x', type: 'person', name: 'A', country: 'IR' } })).rating).toBe(
			'high'
		);
		expect(
			assessRisk(base({ customer: { id: 'x', type: 'person', name: 'A', country: 'Kenya' } })).rating
		).toBe('medium');
	});

	it('treats weak media as medium and corroborated media as high', () => {
		const m = (over: Partial<MediaFinding>) =>
			({ adverse: false, weight: 0.2, category: 'fraud', ...over }) as MediaFinding;
		expect(assessRisk(base({ media: [m({})] })).rating).toBe('medium');
		expect(assessRisk(base({ media: [m({ adverse: true, weight: 0.5 })] })).rating).toBe('high');
	});
});
