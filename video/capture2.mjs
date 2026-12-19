// Product footage for the 3-minute cut: real app, read-only, with a camera that crops onto what each beat is about.
// The page lays out at 1440x810; every frame is a 16:9 clip rendered to 1920x1080, so crops stay sharp.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const EXE = process.argv[2];
const BASE = 'http://localhost:5173';
const FPS = 30;
const W = 1440;
const H = 810;
const OUT = 'frames/product';
rmSync(OUT, { recursive: true, force: true });

const browser = await puppeteer.launch({ executablePath: EXE, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 4 / 3 });
await page.setRequestInterception(true);
// Never trigger screening or other writes: only GETs reach the app's API.
page.on('request', (r) => (r.method() !== 'GET' && r.url().includes('/api/') ? r.abort() : r.continue()));

let dir = '';
let n = 0;
let cam = { x: 0, y: 0, w: W };
const FULL = { x: 0, y: 0, w: W };
const shot = (name) => {
	dir = `${OUT}/${name}`;
	mkdirSync(dir, { recursive: true });
	n = 0;
	cam = { ...FULL };
};
const file = (i) => `${dir}/${String(i).padStart(5, '0')}.jpg`;
const snap = async () => {
	const sy = await page.evaluate(() => scrollY);
	await page.screenshot({
		path: file(n++),
		type: 'jpeg',
		quality: 92,
		clip: { x: cam.x, y: sy + cam.y, width: cam.w, height: (cam.w * 9) / 16, scale: W / cam.w }
	});
};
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
		await page.evaluate((v) => window.scrollTo(0, v), from + (y - from) * ease(i / frames));
		await snap();
	}
};
const camTo = async (to, sec) => {
	const from = { ...cam };
	const frames = Math.round(sec * FPS);
	for (let i = 1; i <= frames; i++) {
		const e = ease(i / frames);
		cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e };
		await snap();
	}
	cam = { ...to };
};
const open = async (path) => {
	await page.goto(BASE + path, { waitUntil: 'networkidle0', timeout: 90000 });
	await page.addStyleTag({
		content: 'html{scroll-behavior:auto!important;scrollbar-width:none}::-webkit-scrollbar{display:none}*{caret-color:transparent}'
	});
	await page.evaluate(() => document.fonts.ready);
	await new Promise((r) => setTimeout(r, 900));
};
// Viewport rect of the element whose label or text starts with `text`, climbed `up` parents.
const rectOf = (text, up = 0) =>
	page.evaluate(
		(t, u) => {
			// Headings first, then labelled sections, then any leaf text: a badge must not win over a section title.
			const heads = [...document.querySelectorAll('h1,h2,h3')];
			const labelled = [...document.querySelectorAll('section[aria-label]')];
			const leaves = [...document.querySelectorAll('p,div,span')].filter((e) => e.children.length === 0);
			let el =
				heads.find((e) => (e.textContent || '').trim().startsWith(t)) ||
				labelled.find((e) => (e.getAttribute('aria-label') || '').startsWith(t)) ||
				leaves.find((e) => (e.textContent || '').trim().toLowerCase().startsWith(t.toLowerCase()));
			for (let i = 0; el && i < u; i++) el = el.parentElement;
			if (!el) return null;
			const r = el.getBoundingClientRect();
			return { x: r.left, y: r.top, w: r.width, h: r.height };
		},
		text,
		up
	);
// A 16:9 camera box around a rect, padded, kept inside the viewport.
const frameOf = (r, pad = 28, min = 760) => {
	if (!r) return { ...FULL };
	let w = Math.min(W, Math.max(min, r.w + pad * 2, ((r.h + pad * 2) * 16) / 9));
	const h = (w * 9) / 16;
	let x = r.x + r.w / 2 - w / 2;
	let y = r.y - pad;
	if (h > H) w = W;
	x = Math.max(0, Math.min(W - w, x));
	y = Math.max(0, Math.min(H - (w * 9) / 16, y));
	return { x, y, w };
};
const yOf = async (text) => {
	const r = await rectOf(text);
	return r ? Math.round(r.y + (await page.evaluate(() => scrollY))) : 0;
};

// Customers dashboard: the headline numbers, then the table with screening result and CRR.
shot('a-dashboard');
await open('/');
await hold(2.5);
await camTo(frameOf(await rectOf('Summary')), 1.4);
await hold(3.5);
await camTo(FULL, 1.2);
await scrollTo((await yOf('Risk categories')) - 24, 2.5);
await hold(4);

// Sergey Ivanov: discounted potential matches with reasons, then the Crustdata identity card.
shot('b-c001');
await open('/case/C001');
await hold(3);
await scrollTo((await yOf('List matches')) - 100, 2.5);
await hold(2.5);
await scrollTo((await yOf('List matches')) + 430, 2.5);
const left = await rectOf('List matches');
await camTo({ x: Math.max(0, (left?.x ?? 0) - 24), y: 30, w: 1060 }, 1.4);
await hold(5);
await camTo(FULL, 1.2);
await camTo(frameOf(await rectOf('Identity (Crustdata)', 1), 24, 720), 1.4);
await hold(4.5);

// Harshil Mathur: Customer Risk Rating with sources, then adverse media that counts toward escalation.
shot('c-harshil');
await open('/case/KYB-razorpay.com-19638');
// Brief: no formulas on screen. Hide the per-article weight breakdown line for this capture only.
await page.evaluate(() => {
	for (const el of document.querySelectorAll('main *')) {
		if (el.children.length === 0 && /×/.test(el.textContent ?? '')) el.style.display = 'none';
	}
});
await hold(2);
await scrollTo((await yOf('Customer Risk Rating')) - 40, 1.8);
await camTo(frameOf(await rectOf('Customer Risk Rating'), 24, 900), 1.4);
await hold(5);
await camTo(FULL, 1.2);
await scrollTo((await yOf('Adverse media')) - 50, 2.2);
const media = await rectOf('Adverse media');
await camTo({ x: Math.max(0, (media?.x ?? 0) - 24), y: Math.max(0, (media?.y ?? 0) - 16), w: 1000 }, 1.4);
await hold(5.5);

// KYB list, then Razorpay on hold with reasons, then Myntra proceeding with the role claim excluded.
shot('d-kyb');
await open('/kyb');
await hold(2.5);
await camTo(frameOf(await rectOf('Screened companies'), 20, 960), 1.4);
await hold(4.5);

shot('e-razorpay');
await open('/kyb/razorpay.com');
await hold(2.5);
await camTo(frameOf(await rectOf('Counterparty decision', 1), 24, 960), 1.4);
await hold(6);
await camTo(FULL, 1.2);
await scrollTo(300, 1.8);
await hold(2);

shot('f-myntra');
await open('/kyb/myntra.com');
await hold(2.5);
await camTo(frameOf(await rectOf('Counterparty decision', 1), 24, 960), 1.4);
await hold(3.5);
await camTo(FULL, 1.2);
await scrollTo(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 2.2);
await camTo(frameOf(await rectOf('Unverified role claims', 1), 24, 900), 1.4);
await hold(4.5);

// Architecture: 5 seconds.
shot('g-architecture');
await open('/architecture');
await hold(5);

await browser.close();
console.log('captured');
