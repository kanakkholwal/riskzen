import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** One OpenSanctions target (sanctioned or PEP), loaded by `scripts/build-index.ts`. */
export const entities = sqliteTable('entities', {
	id: text('id').primaryKey(),
	schema: text('schema').notNull(),
	name: text('name').notNull(),
	aliases: text('aliases', { mode: 'json' }).$type<string[]>().notNull(),
	birthDates: text('birth_dates', { mode: 'json' }).$type<string[]>().notNull(),
	countries: text('countries', { mode: 'json' }).$type<string[]>().notNull(),
	datasets: text('datasets', { mode: 'json' }).$type<string[]>().notNull(),
	programs: text('programs'),
	kind: text('kind', { enum: ['sanction', 'pep'] }).notNull()
});

/** Candidate-retrieval keys (normalised token or phonetic code) per name and alias. */
export const nameKeys = sqliteTable(
	'name_keys',
	{
		key: text('key').notNull(),
		entityId: text('entity_id').notNull()
	},
	(t) => [primaryKey({ columns: [t.key, t.entityId] }), index('name_keys_key').on(t.key)]
);

/** Cache-through store for every Crustdata and LLM response, keyed by sha256 of the request. */
export const apiCache = sqliteTable('api_cache', {
	key: text('key').primaryKey(),
	source: text('source').notNull(),
	body: text('body', { mode: 'json' }).notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

export const screenings = sqliteTable('screenings', {
	id: text('id').primaryKey(),
	customer: text('customer', { mode: 'json' }).notNull(),
	result: text('result', { mode: 'json' }).notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

export const watches = sqliteTable('watches', {
	id: text('id').primaryKey(),
	customerId: text('customer_id').notNull(),
	crustdataWatchId: text('crustdata_watch_id').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
});

/** Durable screening queue: pages enqueue, workers claim via /api/jobs/next, so navigation never cancels work. */
export const jobs = sqliteTable(
	'jobs',
	{
		id: text('id').primaryKey(),
		customer: text('customer', { mode: 'json' }).notNull(),
		status: text('status', { enum: ['queued', 'running', 'done', 'error'] }).notNull(),
		error: text('error'),
		attempts: integer('attempts').notNull().default(0),
		createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
	},
	(t) => [index('jobs_status').on(t.status, t.createdAt)]
);
