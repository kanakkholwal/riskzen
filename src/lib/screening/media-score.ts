import type { IdentityMatch, MediaFinding, MediaTag, SourceTier } from '#lib/types.ts';

const OFFICIAL =
	/(\.gov(\.[a-z]{2})?|\.gov\.in|\.nic\.in|sebi\.gov\.in|enforcementdirectorate|cbi\.gov\.in|justice\.gov|treasury\.gov|fca\.org\.uk|interpol\.int|un\.org|europa\.eu)$/;
const MAJOR = new Set([
	'reuters.com',
	'bloomberg.com',
	'ft.com',
	'wsj.com',
	'nytimes.com',
	'bbc.com',
	'bbc.co.uk',
	'theguardian.com',
	'apnews.com',
	'cnbc.com',
	'economictimes.indiatimes.com',
	'economictimes.com',
	'timesofindia.indiatimes.com',
	'cnbctv18.com',
	'aljazeera.com',
	'dw.com',
	'france24.com',
	'abc.net.au',
	'rte.ie',
	'livemint.com',
	'thehindu.com',
	'thehindubusinessline.com',
	'indianexpress.com',
	'hindustantimes.com',
	'ndtv.com',
	'business-standard.com',
	'moneycontrol.com',
	'financialexpress.com',
	'news18.com',
	'indiatoday.in',
	'scroll.in',
	'theprint.in',
	'thewire.in',
	'barandbench.com',
	'livelaw.in',
	'livelawbiz.com',
	'telegraphindia.com',
	'forbes.com',
	'forbesindia.com',
	'techcrunch.com',
	'inc42.com',
	'entrackr.com',
	'medianama.com',
	'the-ken.com',
	'morningcontext.com'
]);
const SOCIAL =
	/(^|\.)(x\.com|twitter\.com|facebook\.com|instagram\.com|reddit\.com|linkedin\.com|youtube\.com|threads\.net|t\.me|medium\.com|quora\.com)$/;

export function domainOf(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return '';
	}
}

const majorOf = (domain: string) =>
	[...MAJOR].find((d) => domain === d || domain.endsWith(`.${d}`) || d.endsWith(`.${domain}`));

/** Publisher identity for corroboration: m.economictimes.com and bfsi.economictimes.indiatimes.com are one site. */
export function siteOf(domain: string): string {
	const major = majorOf(domain);
	if (major) return major.split('.')[0];
	const parts = domain.split('.');
	const twoPartTld =
		/^(co|com|gov|org|net|ac)$/.test(parts.at(-2) ?? '') && (parts.at(-1)?.length ?? 0) === 2;
	return parts.slice(twoPartTld ? -3 : -2).join('.');
}

export function sourceTier(domain: string): SourceTier {
	if (OFFICIAL.test(domain)) return 'official';
	if (majorOf(domain)) return 'major';
	if (SOCIAL.test(domain)) return 'social';
	return 'other';
}

// Decision (product): a victim, witness, cleared or acquitted subject carries zero weight, whatever the headline.
export const STAGE: Record<MediaTag['legalStage'], number> = {
	convicted: 1,
	charged: 0.85,
	investigation: 0.7,
	settled: 0.5,
	allegation: 0.45,
	acquitted_or_dropped: 0,
	none: 0
};
export const ROLE: Record<MediaTag['subjectRole'], number> = {
	perpetrator: 1,
	accused: 0.9,
	// Decision (product): being mentioned is not adverse media; only an implicated subject counts.
	mentioned: 0,
	victim: 0,
	witness: 0,
	cleared: 0,
	not_subject: 0
};
export const TIER: Record<SourceTier, number> = { official: 1, major: 0.9, other: 0.6, social: 0.3 };

export const ADVERSE_THRESHOLD = 0.35;

/** One unconfirmed source (the smear pattern) gets 0.6; three independent credible outlets get full weight. */
export function corroborationFactor(n: number) {
	return Math.min(1, 0.6 + 0.2 * (n - 1));
}

type Draft = Omit<MediaFinding, 'corroboration' | 'weight' | 'adverse'>;

/** Adds corroboration and weight. Corroboration counts distinct non-social domains per category. */
export function scoreFindings(drafts: Draft[]): MediaFinding[] {
	const domainsByCategory = new Map<string, Set<string>>();
	for (const d of drafts) {
		if (d.category === 'none' || d.tier === 'social' || d.identity === 'namesake_risk') continue;
		if (ROLE[d.subjectRole] === 0) continue;
		const set = domainsByCategory.get(d.category) ?? new Set();
		set.add(siteOf(d.domain));
		domainsByCategory.set(d.category, set);
	}

	return drafts.map((d) => {
		const corroboration = domainsByCategory.get(d.category)?.size ?? 0;
		const identity = d.identity === 'namesake_risk' ? 0 : 1;
		const weight =
			d.category === 'none'
				? 0
				: STAGE[d.legalStage] *
					ROLE[d.subjectRole] *
					TIER[d.tier] *
					corroborationFactor(Math.max(1, corroboration)) *
					identity;
		const rounded = Number(weight.toFixed(2));
		return { ...d, corroboration, weight: rounded, adverse: rounded >= ADVERSE_THRESHOLD };
	});
}

const SUFFIXES =
	/\b(inc|ltd|llc|limited|private|pvt|plc|corp|corporation|co|company|group|technologies|the)\b/g;
const norm = (s: string) =>
	s
		.toLowerCase()
		.replace(/[^a-z0-9\s]/g, ' ')
		.replace(SUFFIXES, ' ')
		.replace(/\s+/g, ' ')
		.trim();

/** Whether an article is about this subject or possibly a namesake. */
export function identityMatch(text: string, anchors: string[], commonName: boolean): IdentityMatch {
	const hay = ` ${norm(text)} `;
	const usable = anchors.map(norm).filter((a) => a.length >= 3);
	if (usable.some((a) => hay.includes(` ${a} `))) return 'confirmed';
	return commonName && usable.length ? 'namesake_risk' : 'name_only';
}

/** The factors behind one article's weight, for showing the arithmetic next to the score. */
export function weightParts(m: MediaFinding) {
	return {
		stage: STAGE[m.legalStage],
		role: ROLE[m.subjectRole],
		tier: TIER[m.tier],
		corroboration: corroborationFactor(Math.max(1, m.corroboration)),
		identity: m.identity === 'namesake_risk' ? 0 : 1,
		categoryNone: m.category === 'none'
	};
}
