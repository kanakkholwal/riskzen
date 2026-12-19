import { describe, expect, it } from 'vitest';
import type { MediaFinding } from '#lib/types.ts';
import { identityMatch, scoreFindings, siteOf, sourceTier } from './media-score.ts';

type Draft = Omit<MediaFinding, 'corroboration' | 'weight' | 'adverse'>;
const draft = (over: Partial<Draft>): Draft => ({
	url: 'https://example.com/a',
	title: 't',
	snippet: 's',
	domain: 'example.com',
	source: 'news',
	tier: 'other',
	identity: 'name_only',
	category: 'fraud',
	subjectRole: 'accused',
	legalStage: 'investigation',
	quote: '',
	taggedBy: 'llm',
	...over
});

describe('scoreFindings', () => {
	it('escalates a probe reported by several major outlets', () => {
		const out = scoreFindings(
			['reuters.com', 'livemint.com', 'thehindu.com'].map((domain) => draft({ domain, tier: 'major' }))
		);
		expect(out.every((f) => f.adverse)).toBe(true);
	});

	it('does not escalate a single uncorroborated blog or social post (smear pattern)', () => {
		expect(scoreFindings([draft({ legalStage: 'allegation' })])[0].adverse).toBe(false);
		expect(scoreFindings([draft({ tier: 'social', source: 'social', domain: 'x.com' })])[0].adverse).toBe(
			false
		);
	});

	it('gives zero weight to victims, acquittals and namesakes', () => {
		expect(scoreFindings([draft({ subjectRole: 'victim', tier: 'major' })])[0].weight).toBe(0);
		expect(scoreFindings([draft({ legalStage: 'acquitted_or_dropped', tier: 'major' })])[0].weight).toBe(0);
		expect(scoreFindings([draft({ identity: 'namesake_risk', tier: 'official' })])[0].weight).toBe(0);
	});
});

describe('identityMatch', () => {
	it('flags a common name with no employer or city in the article', () => {
		expect(identityMatch('Sergey Ivanov accused of laundering', ['CQG, Inc.', 'Denver'], true)).toBe(
			'namesake_risk'
		);
	});

	it('confirms when the employer appears, ignoring legal suffixes', () => {
		expect(identityMatch('Yes Bank founder Rana Kapoor charged', ['Yes Bank Ltd'], false)).toBe('confirmed');
	});

	it('accepts a unique name without anchors', () => {
		expect(identityMatch('Nirav Modi extradition', ['Firestar Diamond'], false)).toBe('name_only');
	});
});

describe('sourceTier', () => {
	it('ranks official above press above social', () => {
		expect(sourceTier('enforcementdirectorate.gov.in')).toBe('official');
		expect(sourceTier('economictimes.indiatimes.com')).toBe('major');
		expect(sourceTier('x.com')).toBe('social');
	});
});

describe('siteOf', () => {
	it('treats subdomains and mirrors of one publisher as one site', () => {
		expect(siteOf('m.economictimes.com')).toBe(siteOf('bfsi.economictimes.indiatimes.com'));
		expect(siteOf('news.example.co.uk')).toBe('example.co.uk');
	});
});
