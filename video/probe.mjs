import puppeteer from 'puppeteer-core';
const exe = process.argv[2];
const browser = await puppeteer.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 810, deviceScaleFactor: 1 });
await page.setRequestInterception(true);
page.on('request', (r) => (r.method() !== 'GET' && r.url().includes('/api/') ? r.abort() : r.continue()));
for (const p of ['/', '/case/C001', '/case/KYB-razorpay.com-19638', '/kyb', '/kyb/razorpay.com', '/kyb/myntra.com', '/architecture']) {
	await page.goto('http://localhost:5173' + p, { waitUntil: 'networkidle0', timeout: 60000 });
	const info = await page.evaluate(() => ({
		h: document.documentElement.scrollHeight,
		heads: [...document.querySelectorAll('h1,h2,h3,[aria-label]')].map((e) => `${e.tagName}:${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 50)}@${Math.round(e.getBoundingClientRect().top + scrollY)}`).slice(0, 18)
	}));
	console.log(p, info.h, info.heads.join(' | '));
}
await browser.close();
