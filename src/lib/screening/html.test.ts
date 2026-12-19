import { describe, expect, it } from 'vitest';
import { articleText, canonicalUrl } from './html.ts';

const page = `<html><head><meta property="og:url" content="https://www.livemint.com/a/b.html">
<link rel="canonical" href="https://www.livemint.com/a/b.html"></head><body><nav><p>Menu link that should not count at all here</p></nav>
<p>The Karnataka High Court refused to quash the SFIO case against the company&#39;s directors on Friday.</p><p>short</p></body></html>`;

describe('canonicalUrl', () => {
	it('reads the publisher URL', () => {
		expect(canonicalUrl(page)).toBe('https://www.livemint.com/a/b.html');
	});
	it('ignores google wrappers', () => {
		expect(canonicalUrl('<link rel="canonical" href="https://www.google.com/goto?x=1">')).toBeNull();
	});
});

describe('articleText', () => {
	it('keeps body paragraphs and drops navigation and fragments', () => {
		expect(articleText(page)).toBe(
			"The Karnataka High Court refused to quash the SFIO case against the company's directors on Friday."
		);
	});
});
