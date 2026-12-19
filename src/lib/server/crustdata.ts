import ky from 'ky';
import PQueue from 'p-queue';
import { z } from 'zod';
import { CRUSTDATA_API_KEY } from '$app/env/private';
import { cached, readCache, writeCache } from './cache.ts';

// Self-serve Starter limits (requests per minute). Raise after checking GET /account/endpoints.
const RPM = { search: 5, enrich: 5, identify: 5, web: 10, watch: 10 } as const;
type Group = keyof typeof RPM;

const queues = Object.fromEntries(
	Object.entries(RPM).map(([group, rpm]) => [group, new PQueue({ intervalCap: rpm, interval: 60_000 })])
) as Record<Group, PQueue>;

const api = ky.create({
	baseUrl: 'https://api.crustdata.com/',
	headers: { 'x-api-version': '2025-11-01' },
	timeout: 60_000,
	// 429s rarely carry Retry-After (they send x-ratelimit-reset), so back off a full window.
	retry: { limit: 2, statusCodes: [429, 503], delay: (n) => 15_000 * n },
	hooks: {
		beforeRequest: [({ request }) => request.headers.set('authorization', `Bearer ${CRUSTDATA_API_KEY}`)]
	}
});

function call<T>(group: Group, path: string, body: unknown, parse: z.ZodType<T>): Promise<T> {
	return cached(`crustdata:${path}`, body, async () => {
		const json = await queues[group].add(() => api.post(path, { json: body }).json());
		return parse.parse(json);
	});
}

// --- Shapes (only the fields we read; everything else passes through) ---

const role = z
	.object({
		name: z.string().nullish(),
		title: z.string().nullish(),
		start_date: z.string().nullish(),
		end_date: z.string().nullish(),
		crustdata_company_id: z.number().nullish()
	})
	.loose();

const school = z
	.object({ school: z.string().nullish(), start_year: z.number().nullish(), end_year: z.number().nullish() })
	.loose();

export const personData = z
	.object({
		crustdata_person_id: z.number(),
		basic_profile: z
			.object({
				name: z.string().nullish(),
				headline: z.string().nullish(),
				current_title: z.string().nullish(),
				location: z.object({ raw: z.string().nullish(), country: z.string().nullish() }).loose().nullish()
			})
			.loose()
			.nullish(),
		social_handles: z
			.object({
				professional_network_identifier: z.object({ profile_url: z.string().nullish() }).loose().nullish()
			})
			.loose()
			.nullish(),
		experience: z
			.object({
				employment_details: z
					.object({ current: z.array(role).nullish(), past: z.array(role).nullish() })
					.loose()
					.nullish()
			})
			.loose()
			.nullish(),
		education: z
			.object({ schools: z.array(school).nullish() })
			.loose()
			.nullish()
	})
	.loose();
export type PersonData = z.infer<typeof personData>;

const matchRows = <K extends 'person_data' | 'company_data', T extends z.ZodType>(key: K, data: T) =>
	z.array(
		z
			.object({
				match_status: z.string().nullish(),
				matches: z.array(
					z
						.object({ confidence_score: z.number().nullish() })
						.extend({ [key]: data } as { [P in K]: T })
						.loose()
				)
			})
			.loose()
	);

const companyPerson = z
	.object({
		crustdata_person_id: z.number().nullish(),
		basic_profile: z
			.object({ name: z.string().nullish(), current_title: z.string().nullish() })
			.loose()
			.nullish(),
		social_handles: z
			.object({
				professional_network_identifier: z.object({ profile_url: z.string().nullish() }).loose().nullish()
			})
			.loose()
			.nullish()
	})
	.loose();

export const companyData = z
	.object({
		crustdata_company_id: z.number(),
		basic_info: z
			.object({ name: z.string().nullish(), primary_domain: z.string().nullish() })
			.loose()
			.nullish(),
		people: z
			.object({
				founders: z.array(companyPerson).nullish(),
				cxos: z.array(companyPerson).nullish(),
				decision_makers: z.array(companyPerson).nullish()
			})
			.loose()
			.nullish(),
		// Shape varies by company (object or list); read defensively in kyb.ts.
		locations: z.unknown().nullish(),
		news: z
			.array(
				z
					.object({
						article_url: z.string().nullish(),
						article_title: z.string().nullish(),
						article_publish_date: z.string().nullish()
					})
					.loose()
			)
			.nullish()
	})
	.loose();
export type CompanyData = z.infer<typeof companyData>;

const webResult = z
	.object({
		source: z.string(),
		title: z.string().nullish(),
		url: z.string().nullish(),
		snippet: z.string().nullish()
	})
	.loose();

// --- Endpoints ---

type Filter = { field: string; type: string; value?: unknown } | { op: 'and' | 'or'; conditions: Filter[] };

export function searchPeople(filters: Filter, limit = 10) {
	return call(
		'search',
		'person/search',
		{ mode: 'exact', filters, fields: ['basic_profile', 'experience', 'education', 'social_handles'], limit },
		z.object({ profiles: z.array(personData), total_count: z.number().nullish() }).loose()
	);
}

const enrichRows = matchRows('person_data', personData);
type EnrichRow = z.infer<typeof enrichRows>[number];
const PER_URL = 'crustdata:person/enrich-url';

/**
 * Enrich by profile URL, cached per URL so one batch call (KYB executives) also serves later single lookups.
 * Max 25 URLs per call; experience and education must be requested explicitly.
 */
export async function enrichPeople(profileUrls: string[]): Promise<EnrichRow[]> {
	const rows = new Map<string, EnrichRow>();
	for (const url of profileUrls) {
		const hit = await readCache<EnrichRow>(PER_URL, url);
		if (hit) rows.set(url, hit);
	}
	const missing = profileUrls.filter((u) => !rows.has(u));
	for (let i = 0; i < missing.length; i += 25) {
		const batch = missing.slice(i, i + 25);
		const body = {
			professional_network_profile_urls: batch,
			fields: ['basic_profile', 'experience', 'education', 'social_handles']
		};
		const json = await queues.enrich.add(() => api.post('person/enrich', { json: body }).json());
		const parsed = enrichRows.parse(json);
		// Rows come back one per input, in input order.
		for (const [j, url] of batch.entries()) {
			const row = parsed[j] ?? { matches: [] };
			rows.set(url, row);
			await writeCache(PER_URL, url, row);
		}
	}
	return profileUrls.map((u) => rows.get(u) ?? { matches: [] });
}

export function identifyCompany(domain: string) {
	return call(
		'identify',
		'company/identify',
		{ domains: [domain], exact_match: true },
		matchRows('company_data', companyData.pick({ crustdata_company_id: true, basic_info: true }).loose())
	);
}

/** Enrich by id (2 credits per match); never by bare domain, which can bill up to 3 lookalikes. */
export function enrichCompany(companyId: number) {
	return call(
		'enrich',
		'company/enrich',
		{ crustdata_company_ids: [companyId], fields: ['basic_info', 'people', 'news', 'locations'] },
		matchRows('company_data', companyData)
	);
}

/** News and social posts in one call (about 1 credit per source per 10 results). */
export function searchWeb(query: string) {
	return call(
		'web',
		'web/search/live',
		{ query, sources: ['news', 'social'] },
		z.object({ results: z.array(webResult) }).loose()
	);
}

// --- Web fetch (resolves Google-wrapped news links on Crustdata's side) ---

const fetchQueue = new PQueue({ intervalCap: 10, interval: 60_000 });
const fetchRow = z
	.object({
		success: z.boolean(),
		url: z.string(),
		title: z.string().nullish(),
		content: z.string().nullish()
	})
	.loose();
export type FetchedPage = { url: string; title: string | null; html: string | null };
const PAGE = 'crustdata:web-fetch-url';

/** 1 credit per page, failures free. Pages are cached per URL as trimmed HTML (D1 rows cap at 2 MB). */
export async function fetchPages(urls: string[]): Promise<Map<string, FetchedPage>> {
	const out = new Map<string, FetchedPage>();
	for (const url of urls) {
		const hit = await readCache<FetchedPage>(PAGE, url);
		if (hit) out.set(url, hit);
	}
	const missing = urls.filter((u) => !out.has(u));
	for (let i = 0; i < missing.length; i += 10) {
		const batch = missing.slice(i, i + 10);
		const json = await fetchQueue.add(() => api.post('web/enrich/live', { json: { urls: batch } }).json());
		const rows = z.array(fetchRow).parse(json);
		for (const [j, url] of batch.entries()) {
			const row = rows[j];
			const page: FetchedPage = {
				url,
				title: row?.title ?? null,
				html: row?.success && row.content ? row.content.slice(0, 400_000) : null
			};
			out.set(url, page);
			if (page.html) await writeCache(PAGE, url, page);
		}
	}
	return out;
}
