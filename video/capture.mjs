// Records the real app (read-only) as 30fps JPEG sequences, one folder per shot, plus title and closing cards.
// Layout at 1440x810, captured at 4/3 device scale: frames are 1920x1080 with app text large enough to read.
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const EXE = process.argv[2];
const BASE = 'http://localhost:5173';
const FPS = 30;
const OUT = 'frames';
rmSync(OUT, { recursive: true, force: true });

const browser = await puppeteer.launch({ executablePath: EXE, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 810, deviceScaleFactor: 4 / 3 });
await page.setRequestInterception(true);
// Never trigger screening or other writes: only GETs reach the app's API.
page.on('request', (r) => (r.method() !== 'GET' && r.url().includes('/api/') ? r.abort() : r.continue()));

let dir = '';
let n = 0;
const shot = (name) => {
	dir = `${OUT}/${name}`;
	mkdirSync(dir, { recursive: true });
	n = 0;
};
const file = (i) => `${dir}/${String(i).padStart(5, '0')}.jpg`;
const snap = async () => page.screenshot({ path: file(n++), type: 'jpeg', quality: 92 });
const hold = async (sec) => {
	await snap();
	const src = file(n - 1);
	for (let i = 1; i < Math.round(sec * FPS); i++) copyFileSync(src, file(n++));
};
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const scrollTo = async (y, sec) => {
	const from = await page.evaluate(() => scrollY);
	const frames = Math.round(sec * FPS);
	for (let i = 1; i <= frames; i++) {
		const at = from + (y - from) * ease(i / frames);
		await page.evaluate((v) => window.scrollTo(0, v), at);
		await snap();
	}
};
const open = async (path) => {
	await page.goto(BASE + path, { waitUntil: 'networkidle0', timeout: 90000 });
	await page.addStyleTag({
		content: 'html{scroll-behavior:auto!important;scrollbar-width:none}::-webkit-scrollbar{display:none}*{caret-color:transparent}'
	});
	await page.evaluate(() => document.fonts.ready);
	await new Promise((r) => setTimeout(r, 900));
};
const yOf = (text) =>
	page.evaluate((t) => {
		const el = [...document.querySelectorAll('h1,h2,h3,section[aria-label]')].find(
			(e) => (e.getAttribute('aria-label') || e.textContent || '').trim().startsWith(t)
		);
		return el ? Math.round(el.getBoundingClientRect().top + scrollY) : 0;
	}, text);

// Customers dashboard: potential matches vs escalated, then the table with screening result and CRR.
shot('02-dashboard');
await open('/');
await hold(3);
await scrollTo((await yOf('Risk categories')) - 24, 2.5);
await hold(3.5);

// C001: discounted potential matches with reasons, Crustdata identity card beside them.
shot('03-c001');
await open('/case/C001');
await hold(2.5);
await scrollTo((await yOf('List matches')) - 120, 2.5);
await hold(2.5);
await scrollTo((await yOf('List matches')) + 420, 2.5);
await hold(4);

// Harshil Mathur: Customer Risk Rating with sources, then adverse media.
shot('04-harshil');
await open('/case/KYB-razorpay.com-19638');
// Brief: no formulas on screen. Hide the per-article weight breakdown line for this capture only.
await page.evaluate(() => {
	for (const el of document.querySelectorAll('main *')) {
		if (el.children.length === 0 && /×/.test(el.textContent ?? '')) el.style.display = 'none';
	}
});
await hold(1.5);
await scrollTo((await yOf('Customer Risk Rating')) - 40, 1.5);
await hold(3.5);
await scrollTo((await yOf('Adverse media')) - 60, 2);
await hold(4.5);

// KYB list, Razorpay (hold) and Myntra (proceed, unverified role claims).
shot('05-kyb');
await open('/kyb');
await hold(4.5);
shot('06-razorpay');
await open('/kyb/razorpay.com');
await hold(3);
await scrollTo(260, 1.5);
await hold(2.5);
shot('07-myntra');
await open('/kyb/myntra.com');
await hold(2);
await scrollTo(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 2);
await hold(3);

// Architecture: 3 seconds.
shot('08-architecture');
await open('/architecture');
await hold(3);

// Title and closing cards in the app's light theme: Inter only, soft surface, no borders.
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
const card = (title, line, foot) => `<!doctype html><html><head><style>
@font-face{font-family:Inter;src:url('${BASE}/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2') format('woff2');font-weight:100 900}
html,body{margin:0;width:1920px;height:1080px;background:oklch(97.5% 0.001 265);font-family:Inter,system-ui,sans-serif;color:oklch(16% 0.002 265);-webkit-font-smoothing:antialiased}
.s{position:absolute;left:50%;top:50%;width:1340px;transform:translate(-50%,-50%);background:#fff;border-radius:28px;padding:96px 104px;box-shadow:0 2px 4px rgb(0 0 0/.04),0 30px 80px -28px rgb(0 0 0/.16)}
h1{margin:0;font-size:128px;font-weight:650;letter-spacing:-.04em;line-height:1}
p{margin:34px 0 0;font-size:46px;font-weight:500;letter-spacing:-.015em;line-height:1.25;color:oklch(50% 0.004 265);max-width:1400px}
p b{color:oklch(16% 0.002 265);font-weight:600}
.f{margin-top:44px;font-size:28px;font-weight:500;color:oklch(54.6% 0.245 262.88)}
</style></head><body><div class="s"><h1>${title}</h1><p>${line}</p>${foot ? `<div class="f">${foot}</div>` : ''}</div></body></html>`;
const still = async (name, html) => {
	writeFileSync(`${OUT}/${name}.html`, html);
	await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
	await page.setContent(html, { waitUntil: 'networkidle0' });
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({ path: `${OUT}/${name}.png`, type: 'png' });
};
await still('01-title', card('RiskZen', 'AML screening that knows <b>who your customer is</b> before it alerts.'));
await still(
	'09-close',
	card(
		'RiskZen',
		'Resolves the customer, discounts false positives with evidence, rates risk and decides <b>before money moves</b>.',
		'Built with Crustdata, OpenSanctions, MiniMax'
	)
);

await browser.close();
console.log('captured');
