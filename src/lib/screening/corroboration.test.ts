import { describe, expect, it } from 'vitest';
import type { MediaFinding, ResolvedProfile } from '#lib/types.ts';
import { corroborate, declaredEmployer } from './corroboration.ts';

const profile = {
	roles: [
		{ company: 'CQG, Inc.', title: 'Software developer', start: '2013-07-01', end: null, current: true }
	]
} as unknown as ResolvedProfile;

describe('declaredEmployer', () => {
	it('agrees when the KYC employer matches the current role', () => {
		expect(declaredEmployer({ id: '1', type: 'person', name: 'S', employer: 'CQG' }, profile)).toBe('agrees');
	});
	it('disagrees when the customer declared a different employer', () => {
		expect(declaredEmployer({ id: '1', type: 'person', name: 'S', employer: 'Google' }, profile)).toBe(
			'disagrees'
		);
	});
});

describe('corroborate', () => {
	it('counts confirmed non-social publishers once each', () => {
		const m = (domain: string, source: MediaFinding['source'], identity: MediaFinding['identity']) =>
			({ domain, url: `https://${domain}/a`, source, identity }) as MediaFinding;
		const c = corroborate({ id: '1', type: 'person', name: 'S', employer: 'CQG' }, profile, [
			m('forbes.com', 'news', 'confirmed'),
			m('forbes.com', 'news', 'confirmed'),
			m('x.com', 'social', 'confirmed'),
			m('blog.example', 'web', 'name_only')
		]);
		expect(c.press.map((p) => p.domain)).toEqual(['forbes.com']);
	});
});

describe('KYB officers', () => {
	it('never treat a Crustdata-derived roster as a customer declaration', () => {
		expect(
			declaredEmployer({ id: 'KYB-razorpay.com-1', type: 'person', name: 'S', employer: 'CQG' }, profile)
		).toBe('not_declared');
	});
});
