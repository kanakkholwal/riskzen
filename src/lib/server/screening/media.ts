import { z } from 'zod';
import { articleText, canonicalUrl } from '#lib/screening/html.ts';
import { domainOf, identityMatch, scoreFindings, sourceTier } from '#lib/screening/media-score.ts';
import {
	type Customer,
	type MediaFinding,
	type MediaTag,
	mediaTagSchema,
	type ResolvedProfile
} from '#lib/types.ts';
import { fetchPages, searchWeb } from '../crustdata.ts';
import { generateObject } from '../llm.ts';

const MAX_ARTICLES = 6;
const NEGATIVE_TERMS =
	'fraud OR bribery OR sanctions OR laundering OR arrested OR scam OR charged OR convicted';

const KEYWORDS: [RegExp, MediaTag['category']][] = [
	[/launder/i, 'money_laundering'],
	[/brib|corrupt|kickback/i, 'bribery_corruption'],
	[/sanction|embargo/i, 'sanctions_evasion'],
	[/terror/i, 'terrorism'],
	[/fraud|scam|ponzi|embezzl/i, 'fraud'],
	[/arrest|charged|convicted|indicted|probe|investigat|penalt|violation|chargesheet/i, 'other_crime']
];

/** Fallback when the LLM fails: category only, role and stage unknown, so weight stays low. */
function keywordTag(text: string): MediaTag {
	const hit = KEYWORDS.find(([re]) => re.test(text));
	return {
		category: hit?.[1] ?? 'none',
		subjectRole: 'mentioned',
		legalStage: 'allegation',
		quote: ''
	};
}

const SYSTEM = `You classify news and social posts for anti-money-laundering adverse media screening.
For each item, judge it only against the given subject (a person or a company, with employer and title when known).
- category: "none" when the item reports no wrongdoing (profiles, product news, interviews, funding).
- subjectRole:
  perpetrator or accused only when the subject is alleged to have done wrong.
  If proceedings name a company's directors, founders or executives, and the subject holds such a role at that company, use accused.
  Use victim, witness or cleared when that is the subject's role. Use mentioned when the subject appears without being implicated,
  and not_subject for a namesake or someone else.
- legalStage: the furthest stage the text states. allegation (claims, complaints, reports), investigation (probe, raid, FIR,
  SFIO or ED case, court refusing to quash), charged (chargesheet, indictment, prosecution filed), convicted, acquitted_or_dropped,
  settled. Never infer a conviction from an arrest or a probe. Use none when category is none.
- quote: a sentence copied verbatim from the text that supports the tag; empty if nothing does.
Return exactly one item per input item, in the same order.`;

/**
 * Adverse media for one customer: Crustdata news and social search, article pages fetched through Crustdata
 * (publisher URL and text, never via Google ourselves), roles and legal stage from MiniMax, weight scored in code.
 */
export async function screenMedia(
	customer: Customer,
	profile: ResolvedProfile | null,
	commonName: boolean
): Promise<MediaFinding[]> {
	const { name } = customer;
	// A low-confidence profile may be a namesake, so its employer and city are not identity anchors.
	const trusted = profile && profile.confidence >= 0.8 ? profile : null;
	const current = trusted?.roles.find((r) => r.current);
	const employer = current?.company ?? customer.employer;
	const city = trusted?.location.raw?.split(',')[0]?.trim();
	const anchors = [employer, city].filter((a): a is string => Boolean(a));

	// Decision (product): the employer narrows the query only for common names; for unique names it hides
	// the story (a fugitive's news rarely names his current employer).
	const byName = `"${name}" (${NEGATIVE_TERMS})`;
	const withEmployer = employer ? `"${name}" "${employer}" (${NEGATIVE_TERMS})` : byName;
	const queries = [...new Set(commonName ? [withEmployer] : [byName, withEmployer])];
	// Empty searches are free, so falling through to the next query costs nothing.
	let results: Awaited<ReturnType<typeof searchWeb>>['results'] = [];
	for (const q of queries) {
		({ results } = await searchWeb(q));
		if (results.length) break;
	}

	const top = results.filter((r) => r.url && r.title).slice(0, MAX_ARTICLES);
	if (!top.length) return [];
	const pages = await fetchPages(top.map((r) => r.url ?? ''));
	const items = top.map((r) => {
		const searchUrl = r.url ?? '';
		const html = pages.get(searchUrl)?.html ?? null;
		const url = (html && canonicalUrl(html)) ?? searchUrl;
		const source: MediaFinding['source'] =
			r.source === 'social' ? 'social' : r.source === 'news' ? 'news' : 'web';
		return {
			url,
			domain: domainOf(url),
			source,
			title: r.title ?? '',
			snippet: r.snippet ?? '',
			text: (html && articleText(html)) || ''
		};
	});

	const subject = {
		name,
		kind: customer.type,
		employer: employer ?? null,
		title: customer.title ?? current?.title ?? null,
		location: trusted?.location.raw ?? customer.country ?? null
	};

	let tags: MediaTag[];
	let taggedBy: MediaFinding['taggedBy'] = 'llm';
	try {
		({ items: tags } = await generateObject(
			'media-tags-v3',
			z.object({ items: z.array(mediaTagSchema) }),
			SYSTEM,
			JSON.stringify({
				subject,
				items: items.map(({ title, snippet, text }) => ({ title, text: text || snippet }))
			}),
			{ think: true }
		));
	} catch (error) {
		console.error('media tagging failed, using keywords', error);
		tags = items.map((i) => keywordTag(`${i.title} ${i.snippet} ${i.text}`));
		taggedBy = 'keywords';
	}

	return scoreFindings(
		items.map(({ text, ...item }, i) => ({
			...item,
			...(tags[i] ?? keywordTag(item.title)),
			tier: sourceTier(item.domain),
			identity: identityMatch(`${item.title} ${item.snippet} ${text}`, anchors, commonName),
			taggedBy
		}))
	);
}
