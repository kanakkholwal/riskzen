import { desc, inArray, sql } from 'drizzle-orm';
import { LEGACY_THRESHOLD, nameKeys, nameScore } from '#lib/matching/normalise.ts';
import type { ListEntity, ListHit } from '#lib/types.ts';
import { getDb, schema } from '../db/index.ts';

const MIN_SCORE = 0.75;
// D1 caps bound parameters at 100 per query.
const CHUNK = 90;

/** List entries whose name or alias resembles `name`, best first. */
export async function findHits(name: string, limit = 20): Promise<ListHit[]> {
	const keys = nameKeys(name);
	if (!keys.length) return [];

	const shared = sql<number>`count(*)`;
	const ranked = await getDb()
		.select({ id: schema.nameKeys.entityId, shared })
		.from(schema.nameKeys)
		.where(inArray(schema.nameKeys.key, keys))
		.groupBy(schema.nameKeys.entityId)
		.orderBy(desc(shared))
		.limit(400);
	const ids = ranked.filter((r) => r.shared >= Math.min(2, keys.length)).map((r) => r.id);

	const entities: ListEntity[] = [];
	for (let i = 0; i < ids.length; i += CHUNK) {
		const chunk = ids.slice(i, i + CHUNK);
		entities.push(
			...(await getDb().select().from(schema.entities).where(inArray(schema.entities.id, chunk)))
		);
	}

	return entities
		.map((entity) => {
			let best = { score: 0, alias: entity.name };
			for (const candidate of [entity.name, ...entity.aliases]) {
				const score = nameScore(name, candidate);
				if (score > best.score) best = { score, alias: candidate };
			}
			return {
				entity,
				nameScore: best.score,
				matchedAlias: best.alias,
				legacyAlert: best.score >= LEGACY_THRESHOLD
			};
		})
		.filter((h) => h.nameScore >= MIN_SCORE)
		.sort((a, b) => b.nameScore - a.nameScore)
		.slice(0, limit);
}
