// Go/no-go: can Crustdata resolve real people who share a sanctioned name? Saves raw JSON to .local/gonogo.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const key = readFileSync('.env', 'utf8').match(/^CRUSTDATA_API_KEY="?([^"\n]*)"?/m)?.[1];
const headers = {
	authorization: `Bearer ${key}`,
	'x-api-version': '2025-11-01',
	'content-type': 'application/json'
};
const post = async (path, body) => {
	const res = await fetch(`https://api.crustdata.com${path}`, {
		method: 'POST',
		headers,
		body: JSON.stringify(body)
	});
	return { status: res.status, credits: res.headers.get('x-credits-used'), body: await res.json() };
};

if (process.argv[2] === 'countries') {
	for (const q of ['United States', 'United Kingdom', 'India', 'United Arab']) {
		const r = await post('/person/search/autocomplete', {
			field: 'basic_profile.location.country',
			query: q,
			limit: 3
		});
		console.log(q, r.status, 'credits', r.credits, JSON.stringify(r.body).slice(0, 200));
	}
	process.exit(0);
}

const cases = JSON.parse(process.argv[2]);
mkdirSync('.local/gonogo', { recursive: true });
for (const [i, c] of cases.entries()) {
	const file = `.local/gonogo/${c.name.replaceAll(' ', '_')}-${c.country.replaceAll(' ', '_')}.json`;
	if (existsSync(file)) {
		console.log('cached', file);
		continue;
	}
	if (i) await new Promise((r) => setTimeout(r, 13_000));
	const r = await post('/person/search', {
		mode: 'exact',
		filters: {
			op: 'and',
			conditions: [
				{ field: 'basic_profile.name', type: '(.)', value: c.name },
				{ field: 'basic_profile.location.country', type: '=', value: c.country }
			]
		},
		fields: ['basic_profile', 'experience', 'education', 'social_handles'],
		limit: 3
	});
	writeFileSync(file, JSON.stringify(r.body, null, 1));
	const p = r.body.profiles ?? [];
	console.log(
		`${c.name} / ${c.country}: status ${r.status}, credits ${r.credits}, total ${r.body.total_count}, got ${p.length}`
	);
	for (const x of p) {
		const cur = x.experience?.employment_details?.current?.[0];
		const allRoles = [
			...(x.experience?.employment_details?.current ?? []),
			...(x.experience?.employment_details?.past ?? [])
		];
		const firstJob = allRoles
			.map((r) => r.start_date)
			.filter(Boolean)
			.sort()[0];
		const edu = (x.education?.schools ?? [])
			.map((s) => s.start_year)
			.filter(Boolean)
			.sort()[0];
		console.log(
			`  - ${x.basic_profile?.name} | ${x.basic_profile?.location?.raw} | ${cur?.title} @ ${cur?.name} | first job ${firstJob} | edu start ${edu}`
		);
	}
}
