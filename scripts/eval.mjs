// Usage: node scripts/eval.mjs [base-url]. Screens data/evals/cases.json one at a time and scores expectations.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { checkCase } from '../src/lib/screening/evals.ts';

const base = process.argv[2] ?? 'http://localhost:5173';
const cases = JSON.parse(readFileSync('data/evals/cases.json', 'utf8'));
mkdirSync('.local/evals', { recursive: true });

let passed = 0;
for (const { customer, expect } of cases) {
	const started = Date.now();
	const res = await fetch(`${base}/api/screen`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(customer)
	});
	const r = await res.json();
	writeFileSync(`.local/evals/${customer.id}.json`, JSON.stringify(r, null, 1));
	if (!res.ok) {
		console.log(`✗ ${customer.id} ${customer.name}: HTTP ${res.status} ${JSON.stringify(r).slice(0, 200)}`);
		continue;
	}

	const cleared = r.decisions.filter((d) => d.verdict === 'likely_false_positive').length;
	const checks = checkCase(r, expect);
	const ok = checks.every((c) => c.pass);
	passed += ok;
	console.log(
		`${ok ? '✓' : '✗'} ${customer.id} ${customer.name} (${Math.round((Date.now() - started) / 1000)}s): overall ${r.overall}, alerts ${r.legacyAlerts}, cleared ${cleared}, profile ${r.profile ? `${r.profile.name} @ ${r.profile.roles.find((x) => x.current)?.company}` : '-'}, livePep ${r.livePep ? r.livePep.title : '-'}`
	);
	for (const c of checks)
		if (!c.pass) console.log(`    failed${c.critical ? ' (CRITICAL)' : ''}: ${c.label}`);
	for (const m of r.media.slice(0, 4))
		console.log(
			`    media[${m.taggedBy}] w=${m.weight} ${m.category} ${m.subjectRole}/${m.legalStage} ${m.tier} ${m.identity} c=${m.corroboration}: ${m.title.slice(0, 70)}`
		);
}
console.log(`\n${passed}/${cases.length} passed`);
