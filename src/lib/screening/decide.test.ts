import { describe, expect, it } from 'vitest';
import type { ListHit, ResolvedProfile } from '#lib/types.ts';
import { decideHit } from './decide.ts';

const hit = (overrides: Partial<ListHit['entity']> = {}): ListHit => ({
	entity: {
		id: 'NK-test',
		schema: 'Person',
		name: 'Sergei Borisovich Ivanov',
		aliases: ['Sergey Ivanov'],
		birthDates: ['1953-01-31'],
		countries: ['ru'],
		datasets: ['US OFAC SDN'],
		programs: null,
		kind: 'sanction',
		...overrides
	},
	nameScore: 0.96,
	matchedAlias: 'Sergey Ivanov',
	legacyAlert: true
});

const denverDev: ResolvedProfile = {
	personId: 1,
	name: 'Sergey Ivanov',
	headline: null,
	location: { raw: 'Denver, Colorado, United States', country: 'United States' },
	roles: [
		{ company: 'CQG, Inc.', title: 'Software developer', start: '2013-07-01', end: null, current: true }
	],
	education: [{ school: 'Uni', startYear: 2008, endYear: 2012 }],
	profileUrl: 'https://www.linkedin.com/in/example',
	method: 'search',
	confidence: 0.95,
	inferredBirthYear: 1990,
	latestBirthYear: 1992,
	namesakes: 1
};

describe('decideHit', () => {
	it('clears when the career-inferred birth year is decades off', () => {
		const d = decideHit({ id: '1', type: 'person', name: 'Sergey Ivanov' }, denverDev, hit());
		expect(d.verdict).toBe('likely_false_positive');
		expect(d.evidence.some((e) => e.hard && e.field === 'birth year')).toBe(true);
	});

	it('does not clear a senior PEP whose first listed role is late in life', () => {
		const modi: ResolvedProfile = {
			...denverDev,
			name: 'Narendra Modi',
			roles: [
				{
					company: 'Government of Gujarat',
					title: 'Chief Minister',
					start: '2001-10-01',
					end: null,
					current: false
				}
			],
			education: [{ school: 'Gujarat University', startYear: null, endYear: null }],
			inferredBirthYear: null,
			latestBirthYear: 1985
		};
		const d = decideHit(
			{ id: '1', type: 'person', name: 'Narendra Modi' },
			modi,
			hit({ name: 'Narendra Modi', aliases: [], birthDates: ['1950-09-17'], countries: ['in'], kind: 'pep' })
		);
		expect(d.verdict).not.toBe('likely_false_positive');
	});

	it('clears when the list person is too young for the career on file', () => {
		const d = decideHit(
			{ id: '1', type: 'person', name: 'Sergey Ivanov' },
			denverDev,
			hit({ birthDates: ['2001-01-01'] })
		);
		expect(d.verdict).toBe('likely_false_positive');
	});

	it('escalates when the customer DOB agrees with the list', () => {
		const d = decideHit({ id: '1', type: 'person', name: 'Sergey Ivanov', dob: '1953-01-31' }, null, hit());
		expect(d.verdict).toBe('escalate');
	});

	it('never clears on country alone', () => {
		const d = decideHit(
			{ id: '1', type: 'person', name: 'Sergey Ivanov', country: 'US' },
			null,
			hit({ birthDates: [] })
		);
		expect(d.verdict).not.toBe('likely_false_positive');
	});

	it('reports insufficient evidence with no profile and no DOB', () => {
		const d = decideHit({ id: '1', type: 'person', name: 'Sergey Ivanov' }, null, hit());
		expect(d.verdict).toBe('insufficient_evidence');
	});

	it('clears an organisation hit for a person', () => {
		const d = decideHit({ id: '1', type: 'person', name: 'Sergey Ivanov' }, null, hit({ schema: 'Company' }));
		expect(d.verdict).toBe('likely_false_positive');
	});
});

describe('decideHit for PEP entries without a birth date', () => {
	const vss: ResolvedProfile = {
		...denverDev,
		name: 'Vijay Shekhar Sharma',
		location: { raw: 'New Delhi, Delhi, India', country: 'India' },
		roles: [
			{ company: 'Paytm', title: 'Founder & CEO', start: '2010-01-01', end: null, current: true },
			{
				company: 'One97 Communications Limited',
				title: 'Founder & CEO',
				start: '2000-01-01',
				end: null,
				current: true
			}
		],
		education: [{ school: 'Delhi College of Engineering', startYear: 1994, endYear: 1998 }],
		inferredBirthYear: 1976,
		latestBirthYear: 1978,
		confidence: 1
	};
	const pep = hit({ name: 'Vijay Sharma', aliases: [], birthDates: [], countries: ['in'], kind: 'pep' });

	it('rules out a politician entry against a long private career with no public office', () => {
		const d = decideHit({ id: '1', type: 'person', name: 'Vijay Shekhar Sharma' }, vss, {
			...pep,
			matchedAlias: 'Vijay Sharma'
		});
		expect(d.verdict).toBe('likely_false_positive');
		expect(d.reasons.join(' ')).toMatch(/private roles/);
	});

	it('keeps the entry open when the career includes public office', () => {
		const mp = {
			...vss,
			roles: [
				{
					company: 'Lok Sabha',
					title: 'Member of Parliament',
					start: '2014-05-01',
					end: null,
					current: true
				},
				...vss.roles
			]
		};
		const d = decideHit({ id: '1', type: 'person', name: 'Vijay Shekhar Sharma' }, mp, {
			...pep,
			matchedAlias: 'Vijay Sharma'
		});
		expect(d.verdict).not.toBe('likely_false_positive');
	});
});

describe('career rule safety', () => {
	it('never uses career to clear a PEP entry that has a birth date', () => {
		const mallyaLike: ResolvedProfile = {
			...denverDev,
			name: 'Vijay Mallya',
			roles: [
				{ company: 'Force India', title: 'Team Principal', start: '2007-01-01', end: null, current: true }
			],
			education: [],
			inferredBirthYear: null,
			latestBirthYear: 1991,
			confidence: 1
		};
		const d = decideHit(
			{ id: '1', type: 'person', name: 'Vijay Mallya' },
			mallyaLike,
			hit({ name: 'Vijay Mallya', aliases: [], birthDates: ['1955-12-18'], countries: ['in'], kind: 'pep' })
		);
		expect(d.verdict).not.toBe('likely_false_positive');
	});
});
