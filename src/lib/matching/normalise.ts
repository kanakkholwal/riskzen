import anyAscii from 'any-ascii';
import { CmpStr } from 'cmpstr';
import { RULES } from '../screening/rules.ts';

const cmp = CmpStr.create({ metric: 'jaroWinkler' });

const HONORIFICS = new Set([
	'mr',
	'mrs',
	'ms',
	'miss',
	'dr',
	'prof',
	'sir',
	'shri',
	'smt',
	'sheikh',
	'shaikh',
	'haji',
	'hajji',
	'gen',
	'col',
	'capt'
]);

/** Transliterate to ASCII, lowercase, strip punctuation and honorifics. Pure, shared with the index script. */
export function nameTokens(name: string): string[] {
	return anyAscii(name)
		.toLowerCase()
		.replace(/[^a-z0-9\s]/g, ' ')
		.split(/\s+/)
		.filter((t) => t.length > 1 && !HONORIFICS.has(t));
}

/** Single-letter parts ("M K" in "Govindraj M K"), which nameTokens drops. */
function initials(name: string): string[] {
	return anyAscii(name)
		.toLowerCase()
		.replace(/[^a-z\s]/g, ' ')
		.split(/\s+/)
		.filter((t) => t.length === 1);
}

export function normaliseName(name: string): string {
	return nameTokens(name).join(' ');
}

/**
 * Retrieval keys stored in `name_keys`: one metaphone code per token.
 * Decision (code): phonetic-only keys keep the D1 index near 10 rows per entity instead of ~25.
 */
export function nameKeys(name: string): string[] {
	const keys = new Set<string>();
	for (const token of nameTokens(name)) {
		if (/\d/.test(token)) continue;
		const code = cmp.phoneticIndex(token, 'metaphone');
		if (code.length >= 2) keys.add(code);
	}
	return [...keys];
}

const jw = (a: string, b: string) => cmp.compare(a, b);

/**
 * Name similarity in [0, 1]: best of sorted-token Jaro-Winkler and a symmetric token-set score.
 * `a` is the customer: its initials must fit the list name, while extra list names never count against it.
 */
export function nameScore(a: string, b: string): number {
	const ta = nameTokens(a);
	const tb = nameTokens(b);
	if (!ta.length || !tb.length) return 0;

	const sorted = jw([...ta].sort().join(' '), [...tb].sort().join(' '));
	const best = (from: string[], to: string[]) =>
		from.reduce((sum, t) => sum + Math.max(...to.map((u) => jw(t, u))), 0) / from.length;
	const tokenSet = (best(ta, tb) + best(tb, ta)) / 2;
	const score = Math.max(sorted, tokenSet);
	// Every token of the shorter name must have a counterpart: "Sophia Rey" is not "Sophia Li", however close the strings.
	const shorter = ta.length <= tb.length ? [ta, tb] : [tb, ta];
	const weakest = Math.min(...shorter[0].map((t) => Math.max(...shorter[1].map((u) => jw(t, u)))));
	const firstLetters = new Set([...tb, ...initials(b)].map((t) => t[0]));
	const initialsClash = initials(a).some((i) => !firstLetters.has(i));
	return weakest < 0.8 || initialsClash ? Math.min(score, LEGACY_THRESHOLD - 0.01) : score;
}

/** What a name-only screener would alert on. */
export const LEGACY_THRESHOLD = RULES.potentialMatchScore;
