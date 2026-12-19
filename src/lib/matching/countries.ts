const names = new Intl.DisplayNames(['en'], { type: 'region' });
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const byName = new Map<string, string>();
for (const a of LETTERS) {
	for (const b of LETTERS) {
		const code = a + b;
		const name = names.of(code);
		if (name && name !== code) byName.set(name.toLowerCase(), code.toLowerCase());
	}
}
// Crustdata spellings that Intl does not produce.
for (const [alias, code] of [
	['united states of america', 'us'],
	['russian federation', 'ru'],
	['uae', 'ae'],
	['uk', 'gb']
] as const) {
	byName.set(alias, code);
}

/** ISO 3166-1 alpha-2 (lowercase, as OpenSanctions stores it) from a code or an English name. */
export function toIso2(country: string | null | undefined): string | null {
	if (!country) return null;
	const v = country.trim().toLowerCase();
	if (/^[a-z]{2}$/.test(v)) return v;
	return byName.get(v) ?? null;
}

/** English name as Crustdata filters expect it ("India", "United States"). */
export function toCountryName(country: string | null | undefined): string | null {
	const iso = toIso2(country);
	return iso ? (names.of(iso.toUpperCase()) ?? null) : null;
}
