import { describe, expect, it } from 'vitest';
import { LEGACY_THRESHOLD, nameKeys, nameScore, nameTokens } from './normalise.ts';

describe('nameTokens', () => {
	it('transliterates and drops honorifics', () => {
		expect(nameTokens('Sheikh Мухаммад Алі')).toEqual(['mukhammad', 'ali']);
	});
});

describe('nameKeys', () => {
	it('gives spelling variants the same phonetic key', () => {
		expect(nameKeys('Mohammed Ali')).toEqual(nameKeys('Muhammad Ali'));
	});
});

describe('nameScore', () => {
	it('alerts on spelling and order variants', () => {
		expect(nameScore('Mohammad Ali', 'ALI, Muhammad')).toBeGreaterThanOrEqual(LEGACY_THRESHOLD);
	});

	it('does not alert on unrelated names', () => {
		expect(nameScore('Priya Sharma', 'Ivan Petrov')).toBeLessThan(LEGACY_THRESHOLD);
	});
});

describe('nameScore surname guard', () => {
	it('does not alert when a surname has no counterpart', () => {
		expect(nameScore('Sophia Rey', 'Sophia Li')).toBeLessThan(LEGACY_THRESHOLD);
		expect(nameScore('Brandon Ruiz Cruz', 'Brandon Lewis')).toBeLessThan(LEGACY_THRESHOLD);
	});

	it('still alerts when the list name is contained in the customer name', () => {
		expect(nameScore('Abdul Rahman Janoo', 'Abdul Rahman')).toBeGreaterThanOrEqual(LEGACY_THRESHOLD);
	});
});

describe('nameScore initials', () => {
	it('does not alert when the customer initials contradict the list name', () => {
		expect(nameScore('Govindraj M K', 'Govindaraja I')).toBeLessThan(LEGACY_THRESHOLD);
	});

	it('alerts when initials fit', () => {
		expect(nameScore('R. Kapoor', 'Rana Kapoor')).toBeGreaterThanOrEqual(LEGACY_THRESHOLD);
	});
});
