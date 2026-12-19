// Renders the problem, solution, how-it-works and close slides as PNG build states (app look: Inter, soft surfaces).
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const EXE = process.argv[2];
const BASE = 'http://localhost:5173';
const OUT = 'frames/slides';
mkdirSync(OUT, { recursive: true });

const css = `
@font-face{font-family:Inter;src:url('${BASE}/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2') format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;background:oklch(97.5% 0.001 265);font-family:Inter,system-ui,sans-serif;color:oklch(16% 0.002 265);-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.page{position:absolute;inset:0;padding:110px 150px;display:flex;flex-direction:column;justify-content:center;gap:56px}
.eyebrow{font-size:26px;font-weight:600;color:oklch(54.6% 0.245 262.88);letter-spacing:.01em}
h1{font-size:76px;font-weight:650;letter-spacing:-.03em;line-height:1.08;max-width:1500px}
h1 .m{color:oklch(50% 0.004 265)}
.row{display:grid;gap:28px}
.card{background:#fff;border-radius:24px;padding:36px 38px;box-shadow:0 2px 4px rgb(0 0 0/.04),0 24px 60px -28px rgb(0 0 0/.16);transition:none}
.card .k{font-size:22px;font-weight:600;color:oklch(54.6% 0.245 262.88)}
.card .t{font-size:34px;font-weight:600;letter-spacing:-.015em;line-height:1.2;margin-top:10px}
.card .d{font-size:24px;line-height:1.4;color:oklch(50% 0.004 265);margin-top:12px}
.big{font-size:220px;font-weight:700;letter-spacing:-.05em;line-height:.9}
.note{font-size:26px;color:oklch(50% 0.004 265);line-height:1.4}
.hide{visibility:hidden}
.pipe{display:grid;grid-template-columns:repeat(5,1fr);gap:22px;position:relative}
.pipe .card{padding:30px 28px;min-height:330px}
.pipe .n{width:44px;height:44px;border-radius:50%;background:oklch(54.6% 0.245 262.88);color:#fff;display:grid;place-items:center;font-size:22px;font-weight:600}
.pipe .t{font-size:29px}
.pipe .d{font-size:21px}
.src{display:inline-block;margin-top:16px;font-size:19px;font-weight:600;padding:7px 12px;border-radius:9px;background:oklch(54.6% 0.245 262.88 / .09);color:oklch(48% 0.2 262.88)}
.foot{font-size:30px;font-weight:600}
.foot span{color:oklch(54.6% 0.245 262.88)}
`;
const doc = (body) => `<!doctype html><html><head><style>${css}</style></head><body><div class="page">${body}</div></body></html>`;
const show = (i, k) => (i < k ? '' : ' hide');

const slides = {
	// Problem 1: the obligation
	p1: (k) => `<div class="eyebrow">The problem</div>
		<h1>Every bank and fintech must screen every customer <span class="m">against sanctions and PEP lists.</span></h1>
		<div class="row" style="grid-template-columns:repeat(3,1fr)">
			<div class="card${show(0, k)}"><div class="k">Sanctions</div><div class="t">UN, OFAC, EU, UK and national lists</div><div class="d">Freeze and report on a true match.</div></div>
			<div class="card${show(1, k)}"><div class="k">Politically exposed persons</div><div class="t">Ministers, MPs, judges, officials</div><div class="d">Enhanced due diligence and approval.</div></div>
			<div class="card${show(2, k)}"><div class="k">Regulation in India</div><div class="t">RBI KYC Master Direction and PMLA</div><div class="d">Screen at onboarding and keep screening.</div></div>
		</div>`,
	// Problem 2: the flood
	p2: (k) => `<div class="eyebrow">The problem</div>
		<h1>Name matching floods analysts.</h1>
		<div class="row" style="grid-template-columns:1.1fr 1fr;align-items:center">
			<div class="card" style="padding:48px 52px"><div class="k">One customer: Sergey Ivanov</div><div class="big" style="margin-top:18px">16</div><div class="d" style="font-size:30px;margin-top:14px">potential matches in our sanctions and PEP list data</div></div>
			<div class="card${show(0, k)}" style="padding:48px 52px"><div class="t" style="font-size:44px;margin-top:0">Over 90%</div><div class="d" style="font-size:30px">of screening alerts are false positives, by commonly cited figures.</div></div>
		</div>`,
	// Problem 3: cleared by hand
	p3: (k) => `<div class="eyebrow">The problem</div>
		<h1>Each one is cleared by hand.</h1>
		<div class="row" style="grid-template-columns:repeat(3,1fr)">
			<div class="card${show(0, k)}"><div class="k">Step 1</div><div class="t">Search the employer</div><div class="d">Is this the same person, or a namesake?</div></div>
			<div class="card${show(1, k)}"><div class="k">Step 2</div><div class="t">Check the age</div><div class="d">Does the birth year fit the list entry?</div></div>
			<div class="card${show(2, k)}"><div class="k">Step 3</div><div class="t">Check the location</div><div class="d">Then write it up, alert after alert.</div></div>
		</div>
		<div class="foot${show(3, k)}">Slow. Costly. <span>Inconsistent.</span></div>`,
	// Solution
	s1: (k) => `<div class="eyebrow">The solution</div>
		<h1>RiskZen works out who the customer is <span class="m">before it alerts.</span></h1>
		<div class="row" style="grid-template-columns:repeat(5,1fr)">
			${[
				['Identity', 'Resolves the real person with Crustdata'],
				['Evidence', 'Discounts namesakes only on hard evidence'],
				['Adverse media', 'Weighs news by credibility and stage'],
				['Risk', 'Rates every customer: Customer Risk Rating'],
				['Payments', 'Screens payees before money moves']
			]
				.map(([a, b], i) => `<div class="card${show(i, k)}" style="padding:30px 28px"><div class="k">${a}</div><div class="t" style="font-size:28px">${b}</div></div>`)
				.join('')}
		</div>
		<div class="foot${show(5, k)}">Every decision cites its <span>source.</span></div>`,
	// How it works: the pipeline
	h1: (k) => `<div class="eyebrow">How it works</div>
		<h1>Five steps, every one explained.</h1>
		<div class="pipe">
			${[
				['Potential matches', '172,000 sanctioned people and PEPs, matched with transliteration and phonetics.', 'OpenSanctions'],
				['Identity', 'Who the customer really is: employer, career, education, location.', 'Crustdata'],
				['Discount on hard evidence', 'Birth year, entity type, or a private career with no public office.', 'Rules'],
				['Adverse media', 'Legal stage, the subject’s role, source credibility and corroboration.', 'Crustdata and MiniMax'],
				['Risk and decision', 'Customer Risk Rating, then proceed, hold or block before money moves.', 'Rules']
			]
				.map(([t, d, s], i) => `<div class="card${show(i, k)}"><div class="n">${i + 1}</div><div class="t" style="margin-top:20px">${t}</div><div class="d">${d}</div><div class="src">${s}</div></div>`)
				.join('')}
		</div>`,
	// How it works: rules vs model, and Crustdata calls
	h2: (k) => `<div class="eyebrow">How it works</div>
		<h1>Rules decide. <span class="m">The model only reads articles.</span></h1>
		<div class="row" style="grid-template-columns:1fr 1fr">
			<div class="card${show(0, k)}"><div class="k">Rules, in code</div><div class="t">Discount or keep a match, rate the risk, decide the payment</div><div class="d">Deterministic, tested and the same every time.</div></div>
			<div class="card${show(1, k)}"><div class="k">MiniMax</div><div class="t">Reads each article: who did what, at what legal stage</div><div class="d">It classifies and drafts. It never clears or escalates anyone.</div></div>
		</div>`,
	h3: (k) => `<div class="eyebrow">How it works</div>
		<h1>Where Crustdata comes in.</h1>
		<div class="row" style="grid-template-columns:repeat(4,1fr)">
			${[
				['Person search and enrich', 'Resolve the customer: career, education, location'],
				['Company identify and enrich', 'Directors and KMP for KYB'],
				['Web search', 'News and social posts about the subject'],
				['Web fetch', 'The real publisher and the article text']
			]
				.map(([t, d], i) => `<div class="card${show(i, k)}"><div class="k">Crustdata</div><div class="t">${t}</div><div class="d">${d}</div></div>`)
				.join('')}
		</div>`,
	// Close
	c1: () => `<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:40px">
		<h1 style="font-size:150px;letter-spacing:-.045em">RiskZen</h1>
		<div style="font-size:52px;font-weight:500;letter-spacing:-.015em;line-height:1.25;color:oklch(50% 0.004 265);max-width:1500px">AML screening that resolves the customer, discounts false positives with evidence, and decides <b style="color:oklch(16% 0.002 265);font-weight:600">before money moves.</b></div>
		<div class="foot" style="font-size:34px">Built with <span>Crustdata, OpenSanctions, MiniMax</span></div>
		<div class="note" style="font-size:32px">github.com/kanakkholwal/riskzen</div>
	</div>`
};
const states = { p1: [0, 1, 2, 3], p2: [0, 1], p3: [0, 1, 2, 3, 4], s1: [0, 1, 2, 3, 4, 5, 6], h1: [0, 1, 2, 3, 4, 5], h2: [0, 1, 2], h3: [0, 1, 2, 3, 4], c1: [0] };

const browser = await puppeteer.launch({ executablePath: EXE, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.goto(BASE + '/favicon.svg', { waitUntil: 'load' });
for (const [name, ks] of Object.entries(states)) {
	for (const k of ks) {
		await page.setContent(doc(slides[name](k)), { waitUntil: 'load' });
		await page.evaluate(() => document.fonts.ready);
		await page.screenshot({ path: `${OUT}/${name}-${k}.png` });
	}
}
await browser.close();
console.log('slides rendered');
