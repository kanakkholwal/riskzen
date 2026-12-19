import { pendingJobs } from '#lib/server/jobs.ts';
import {
	companyPeople,
	kybPrefix,
	normaliseDomain,
	savedKybResults,
	type UnverifiedOfficer
} from '#lib/server/screening/kyb.ts';
import type { Customer } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

/**
 * Saved results plus the officer roster. The roster loads only once a company was screened (cached, so free),
 * and results for people who no longer pass officer verification are dropped from the view.
 */
export const load: PageServerLoad = async ({ params }) => {
	const domain = normaliseDomain(params.domain);
	let saved = await savedKybResults(domain);
	let unverified: UnverifiedOfficer[] = [];
	if (saved.length) {
		try {
			const company = await companyPeople(domain);
			if (company) {
				unverified = company.unverified;
				const keep = new Set([kybPrefix(domain), ...company.people.map((p) => p.id)]);
				saved = saved.filter((r) => keep.has(r.customer.id));
			}
		} catch (error) {
			console.warn('roster unavailable', error);
		}
	}
	const pending = (await pendingJobs())
		.filter((j) => j.status !== 'error' && j.id.startsWith(kybPrefix(domain)))
		.map((j) => j.customer as Customer);
	return { domain, saved, unverified, pending };
};
