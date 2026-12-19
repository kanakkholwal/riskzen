import { and, eq, inArray, lt, or, sql } from 'drizzle-orm';
import type { Customer, ScreeningResult } from '#lib/types.ts';
import { getDb, schema } from './db/index.ts';
import { screenCustomer } from './screening/screen.ts';

const STALE_MS = 3 * 60_000;
const MAX_ATTEMPTS = 3;

/** Queues customers (job id = customer id, so a re-screen re-queues the same job). */
export async function enqueue(customers: Customer[]): Promise<number> {
	const now = new Date();
	for (const customer of customers) {
		await getDb()
			.insert(schema.jobs)
			.values({ id: customer.id, customer, status: 'queued', attempts: 0, createdAt: now, updatedAt: now })
			.onConflictDoUpdate({
				target: schema.jobs.id,
				set: { customer, status: 'queued', error: null, attempts: 0, updatedAt: now }
			});
	}
	return customers.length;
}

/**
 * Claims the oldest queued job (or one abandoned while running) in a single UPDATE, so concurrent workers never
 * take the same job, then screens it.
 */
export async function runNext(): Promise<{ id: string; result?: ScreeningResult; error?: string } | null> {
	const now = Date.now();
	const staleBefore = new Date(now - STALE_MS);
	const claimable = or(
		eq(schema.jobs.status, 'queued'),
		and(eq(schema.jobs.status, 'running'), lt(schema.jobs.updatedAt, staleBefore))
	);
	const [job] = await getDb()
		.update(schema.jobs)
		.set({ status: 'running', updatedAt: new Date(now), attempts: sql`${schema.jobs.attempts} + 1` })
		.where(
			eq(
				schema.jobs.id,
				sql`(select ${schema.jobs.id} from ${schema.jobs} where ${claimable} order by ${schema.jobs.createdAt} limit 1)`
			)
		)
		.returning();
	if (!job) return null;

	try {
		const result = await screenCustomer(job.customer as Customer);
		await getDb()
			.update(schema.jobs)
			.set({ status: 'done', updatedAt: new Date() })
			.where(eq(schema.jobs.id, job.id));
		return { id: job.id, result };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		const retry = job.attempts < MAX_ATTEMPTS;
		await getDb()
			.update(schema.jobs)
			.set({ status: retry ? 'queued' : 'error', error: message.slice(0, 500), updatedAt: new Date() })
			.where(eq(schema.jobs.id, job.id));
		return { id: job.id, error: message };
	}
}

export async function pendingJobs() {
	return getDb()
		.select({
			id: schema.jobs.id,
			customer: schema.jobs.customer,
			status: schema.jobs.status,
			error: schema.jobs.error
		})
		.from(schema.jobs)
		.where(inArray(schema.jobs.status, ['queued', 'running', 'error']));
}
