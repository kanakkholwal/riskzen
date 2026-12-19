import { like } from 'drizzle-orm';
import { type CounterpartyDecision, counterpartyDecision } from '#lib/screening/counterparty.ts';
import { resultCounts } from '#lib/screening/memo.ts';
import { getDb, schema } from '#lib/server/db/index.ts';
import { pendingJobs } from '#lib/server/jobs.ts';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

export interface CompanySummary {
	domain: string;
	name: string;
	officers: number;
	escalated: number;
	adverseMedia: number;
	livePeps: number;
	decision: CounterpartyDecision;
	topReason: string;
	screenedAt: string;
	/** Officers saved but the company's own screening is missing (a run cut short). */
	incomplete: boolean;
}

/** `KYB-<domain>` for the company, `KYB-<domain>-<personId>` for officers. */
function domainOf(id: string): string {
	const rest = id.slice('KYB-'.length);
	const officer = rest.match(/^(.+\..+)-([^-.]+)$/);
	return officer ? officer[1] : rest;
}

/** Every company with any saved KYB screening, grouped by domain (no Crustdata calls). */
export const load: PageServerLoad = async () => {
	const rows = await getDb()
		.select({ id: schema.screenings.id, result: schema.screenings.result })
		.from(schema.screenings)
		.where(like(schema.screenings.id, 'KYB-%'));

	const groups = new Map<string, ScreeningResult[]>();
	for (const r of rows) {
		const result = r.result as ScreeningResult;
		const domain = result.customer.type === 'company' ? r.id.slice('KYB-'.length) : domainOf(r.id);
		groups.set(domain, [...(groups.get(domain) ?? []), result]);
	}

	const pending = await pendingJobs();
	const running = new Set(
		pending.filter((j) => j.status !== 'error' && j.id.startsWith('KYB-')).map((j) => domainOf(j.id))
	);

	const companies: (CompanySummary & { inProgress: boolean })[] = [...groups].map(([domain, group]) => {
		const company = group.find((r) => r.customer.type === 'company');
		const people = group.filter((r) => r.customer.type === 'person');
		const { decision, reasons } = counterpartyDecision(group);
		return {
			domain,
			name: company?.customer.name ?? people[0]?.customer.employer ?? domain,
			officers: people.length,
			escalated: people.filter((r) => r.overall === 'escalate').length,
			adverseMedia: group.filter((r) => resultCounts(r).adverseMedia > 0).length,
			livePeps: people.filter((r) => r.livePep).length,
			decision,
			topReason: company ? (reasons[0]?.text ?? '') : 'Company screening missing: open and re-check',
			screenedAt:
				group
					.map((r) => r.screenedAt)
					.sort()
					.at(-1) ?? '',
			incomplete: !company,
			inProgress: running.has(domain)
		};
	});
	for (const j of pending) {
		const customer = j.customer as Customer;
		const domain = domainOf(j.id);
		if (j.status === 'error' || customer.type !== 'company' || groups.has(domain)) continue;
		companies.push({
			domain,
			name: customer.name,
			officers: 0,
			escalated: 0,
			adverseMedia: 0,
			livePeps: 0,
			decision: 'hold',
			topReason: 'Screening in progress',
			screenedAt: new Date().toISOString(),
			incomplete: true,
			inProgress: true
		});
	}
	companies.sort((a, b) => b.screenedAt.localeCompare(a.screenedAt));
	return { companies };
};
