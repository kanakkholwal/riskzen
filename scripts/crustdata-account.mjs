// Free calls only: credit balance and per-endpoint access + rate limits.
import { readFileSync } from 'node:fs';

const key = readFileSync('.env', 'utf8').match(/^CRUSTDATA_API_KEY="?([^"\n]*)"?/m)?.[1];
if (!key) throw new Error('CRUSTDATA_API_KEY missing in .env');
const headers = { authorization: `Bearer ${key}`, 'x-api-version': '2025-11-01' };
const get = async (path) => {
	const res = await fetch(`https://api.crustdata.com${path}`, { headers });
	return {
		status: res.status,
		credits: res.headers.get('x-credits-used'),
		body: await res.json().catch(() => null)
	};
};

const credits = await get('/account/credits');
console.log('credits', credits.status, JSON.stringify(credits.body));
for (const path of [
	'/person/search',
	'/person/enrich',
	'/company/identify',
	'/company/enrich',
	'/web/search/live',
	'/watch/person'
]) {
	const r = await get(`/account/endpoints?path=${encodeURIComponent(path)}`);
	const e = Array.isArray(r.body) ? r.body[0] : (r.body?.endpoints?.[0] ?? r.body);
	console.log(
		path,
		r.status,
		'charged:',
		r.credits,
		JSON.stringify({
			status: e?.status,
			rpm: e?.rate_limit ?? e?.rate_limit_rpm ?? e?.rpm,
			price: e?.price ?? e?.pricing
		}).slice(0, 300)
	);
}
