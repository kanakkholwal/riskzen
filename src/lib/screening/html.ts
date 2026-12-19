const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}s*=s*["']([^"']+)["']`, 'i'))?.[1];

/** Publisher URL from canonical or og:url, so redirect wrappers are never followed by us. */
export function canonicalUrl(html: string): string | null {
	for (const tag of html.match(/<(link|meta)\b[^>]*>/gi) ?? []) {
		const isCanonical =
			/rel\s*=\s*["']canonical["']/i.test(tag) || /property\s*=\s*["']og:url["']/i.test(tag);
		const href = isCanonical ? (attr(tag, 'href') ?? attr(tag, 'content')) : undefined;
		if (href && /^https?:\/\//.test(href) && !/\bgoogle\./.test(href)) return href;
	}
	return null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

/** Readable paragraph text, capped; enough for the LLM to see who is accused of what. */
export function articleText(html: string, max = 1500): string {
	const body = html
		.replace(/<(script|style|noscript|svg|nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ')
		.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi);
	const text = (body ?? [])
		.map((p) =>
			p
				.replace(/<[^>]+>/g, ' ')
				.replace(/&(#?\w+);/g, (m, e: string) => ENTITIES[e] ?? m)
				.replace(/\s+/g, ' ')
				.trim()
		)
		.filter((p) => p.length > 40)
		.join(' ');
	return text.slice(0, max);
}
