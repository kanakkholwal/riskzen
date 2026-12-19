import { eq } from 'drizzle-orm';
import { getDb, schema } from './db/index.ts';

async function cacheKey(source: string, request: unknown): Promise<string> {
	const input = `${source}:${JSON.stringify(request)}`;
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function readCache<T>(source: string, request: unknown): Promise<T | undefined> {
	const key = await cacheKey(source, request);
	const [hit] = await getDb().select().from(schema.apiCache).where(eq(schema.apiCache.key, key)).limit(1);
	return hit ? (hit.body as T) : undefined;
}

export async function writeCache(source: string, request: unknown, body: unknown): Promise<void> {
	const key = await cacheKey(source, request);
	await getDb()
		.insert(schema.apiCache)
		.values({ key, source, body, createdAt: new Date() })
		.onConflictDoNothing();
}

/** Returns the cached body for (source, request) or runs `load` and stores its result. A throw stores nothing. */
export async function cached<T>(source: string, request: unknown, load: () => Promise<T>): Promise<T> {
	const hit = await readCache<T>(source, request);
	if (hit !== undefined) return hit;
	const body = await load();
	await writeCache(source, request, body);
	return body;
}
