import { and, like, notInArray } from 'drizzle-orm';
import { toIso2 } from '#lib/matching/countries.ts';
import { counterpartyDecision } from '#lib/screening/counterparty.ts';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import { enrichCompany, enrichPeople, identifyCompany } from '../crustdata.ts';
import { getDb, schema } from '../db/index.ts';
import { screenCustomer } from './screen.ts';

const MAX_PEOPLE = 10;
const MAX_CANDIDATES = 16;

export interface UnverifiedOfficer {
	name: string;
	title: string | null;
	reason: string;
	profileUrl: string | null;
}

export interface KybCompany {
	domain: string;
	companyId: number;
	name: string;
	country: string | null;
	subject: Customer;
	people: Customer[];
	/** Profiles that claim a role but fail verification; shown, never screened into the decision. */
	unverified: UnverifiedOfficer[];
}

export const kybPrefix = (domain: string) => `KYB-${domain}`;

export function normaliseDomain(input: string): string {
	return input
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, '')
		.replace(/^www\./, '')
		.split('/')[0];
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** First country found anywhere in the enrich `locations` group, whose shape varies by company. */
function countryOf(locations: unknown): string | null {
	const queue: unknown[] = [locations];
	while (queue.length) {
		const v = queue.shift();
		if (Array.isArray(v)) queue.push(...v);
		else if (v && typeof v === 'object') {
			for (const [k, inner] of Object.entries(v)) {
				if (/country/i.test(k) && typeof inner === 'string' && toIso2(inner)) return toIso2(inner);
				if (typeof inner === 'object') queue.push(inner);
			}
		}
	}
	return null;
}

/**
 * Company plus officers who pass verification. Crustdata's company people include anyone whose profile claims a
 * role, so self-declared founders elsewhere in the world are excluded.
 * Decision (product): an officer counts only with a current role at the company and a location in its country.
 */
export async function companyPeople(domainInput: string): Promise<KybCompany | null> {
	const domain = normaliseDomain(domainInput);
	const [identified] = await identifyCompany(domain);
	const companyId = identified?.matches[0]?.company_data.crustdata_company_id;
	if (!companyId) return null;

	const [enriched] = await enrichCompany(companyId);
	const data = enriched?.matches[0]?.company_data;
	const name = data?.basic_info?.name ?? domain;
	const groups = data?.people;
	const seen = new Set<string>();
	const candidates: Customer[] = [];
	for (const p of [
		...(groups?.cxos ?? []),
		...(groups?.founders ?? []),
		...(groups?.decision_makers ?? [])
	]) {
		const personName = p.basic_profile?.name;
		if (!personName) continue;
		const key = String(p.crustdata_person_id ?? personName.toLowerCase());
		if (seen.has(key) || candidates.length >= MAX_CANDIDATES) continue;
		seen.add(key);
		const url = p.social_handles?.professional_network_identifier?.profile_url ?? undefined;
		candidates.push({
			id: `${kybPrefix(domain)}-${key}`,
			type: 'person',
			name: personName,
			title: p.basic_profile?.current_title ?? undefined,
			employer: name,
			profileUrl: url && /^https?:\/\//.test(url) ? url : undefined
		});
	}

	const urls = candidates.flatMap((p) => (p.profileUrl ? [p.profileUrl] : []));
	const rows = urls.length ? await enrichPeople(urls) : [];
	const byUrl = new Map(urls.map((u, i) => [u, rows[i]?.matches[0]?.person_data]));
	const located = [...byUrl.values()].map((p) => toIso2(p?.basic_profile?.location?.country)).filter(Boolean);
	const tally = new Map<string, number>();
	for (const c of located) tally.set(c as string, (tally.get(c as string) ?? 0) + 1);
	const majority = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
	const country = countryOf(data?.locations) ?? majority;

	const people: Customer[] = [];
	const unverified: UnverifiedOfficer[] = [];
	for (const c of candidates) {
		const person = c.profileUrl ? byUrl.get(c.profileUrl) : undefined;
		const reject = (reason: string) =>
			unverified.push({ name: c.name, title: c.title ?? null, reason, profileUrl: c.profileUrl ?? null });
		if (!person) {
			reject('No public profile to verify the claimed role');
			continue;
		}
		const current = person.experience?.employment_details?.current ?? [];
		const employedHere = current.some((r) => {
			const a = squash(r.name ?? '');
			const b = squash(name);
			return a.length > 2 && (a.includes(b) || b.includes(a));
		});
		const home = toIso2(person.basic_profile?.location?.country);
		if (!employedHere) reject(`Profile shows no current role at ${name}`);
		else if (country && home && home !== country) {
			reject(
				`Based in ${person.basic_profile?.location?.raw ?? home.toUpperCase()}; ${name} is in ${country.toUpperCase()}`
			);
		} else if (people.length < MAX_PEOPLE) people.push(c);
	}

	await pruneStaleOfficers(
		domain,
		people.map((p) => p.id)
	);
	return {
		domain,
		companyId,
		name,
		country,
		subject: { id: kybPrefix(domain), type: 'company', name, country: country?.toUpperCase() },
		people,
		unverified
	};
}

/** Drops saved screenings of people who no longer pass officer verification, so roll-ups never count them. */
async function pruneStaleOfficers(domain: string, keep: string[]) {
	const officerRows = like(schema.screenings.id, `${kybPrefix(domain)}-%`);
	await getDb()
		.delete(schema.screenings)
		.where(keep.length ? and(officerRows, notInArray(schema.screenings.id, keep)) : officerRows);
}

export async function savedKybResults(domain: string): Promise<ScreeningResult[]> {
	const rows = await getDb()
		.select({ result: schema.screenings.result })
		.from(schema.screenings)
		.where(like(schema.screenings.id, `${kybPrefix(domain)}%`));
	return rows.map((r) => r.result as ScreeningResult);
}

/** Full server-side KYB run, used by the agent API. Cached steps make repeat calls fast and free. */
export async function runKyb(domain: string) {
	const company = await companyPeople(domain);
	if (!company) return null;
	const results: ScreeningResult[] = [];
	const failed: string[] = [];
	for (const c of [company.subject, ...company.people]) {
		try {
			results.push(await screenCustomer(c));
		} catch (error) {
			console.error('KYB screening failed', c.id, error);
			failed.push(c.name);
		}
	}
	const outcome = counterpartyDecision(results);
	// Decision (product): an unscreened officer is never silently passed; the payment waits for a human.
	if (failed.length) {
		if (outcome.decision === 'proceed') outcome.reasons.length = 0;
		if (outcome.decision !== 'block') outcome.decision = 'hold';
		outcome.reasons.push({
			text: `Screening incomplete for ${failed.join(', ')}; retry shortly`,
			caseId: null,
			source: null
		});
	}
	return { company, results, ...outcome };
}
