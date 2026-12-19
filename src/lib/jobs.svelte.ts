import type { Customer, ScreeningResult } from '#lib/types.ts';

type JobStatus = 'queued' | 'running' | 'done' | 'error';
type Listener = (result: ScreeningResult) => void;

// Decision (architecture): workers stay at 3; Crustdata's 5 requests per minute is the real limit.
const WORKERS = 3;

/**
 * App-wide screening runner. Lives outside any page, so route changes never cancel it; the queue itself is in D1,
 * so a reload resumes where it stopped. Pages read `status` and subscribe with `onResult`.
 */
class ScreeningRunner {
	status = $state<Record<string, JobStatus>>({});
	errors = $state<Record<string, string>>({});
	results = $state<Record<string, ScreeningResult>>({});
	active = $state(false);
	#listeners = new Set<Listener>();

	get remaining() {
		return Object.values(this.status).filter((s) => s === 'queued' || s === 'running').length;
	}

	onResult(listener: Listener) {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}

	async enqueue(customers: Customer[]) {
		if (!customers.length) return;
		for (const c of customers) this.status[c.id] = 'queued';
		const res = await fetch('/api/jobs', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ customers })
		});
		if (!res.ok) throw new Error(await res.text());
		void this.start();
	}

	/** Picks up jobs left queued or running by an earlier tab or a reload. */
	async resume() {
		const jobs = await this.#sync();
		if (jobs.some((j) => j.status !== 'error')) void this.start();
	}

	/** Server truth for jobs not yet done (failed jobs end as error after 3 attempts). */
	async #sync() {
		const res = await fetch('/api/jobs').catch(() => null);
		if (!res?.ok) return [];
		const { jobs }: { jobs: { id: string; status: JobStatus; error: string | null }[] } = await res.json();
		for (const j of jobs) {
			this.status[j.id] = j.status;
			if (j.error) this.errors[j.id] = j.error;
		}
		return jobs;
	}

	async start() {
		if (this.active) return;
		this.active = true;
		try {
			await Promise.all(Array.from({ length: WORKERS }, () => this.#work()));
		} finally {
			this.active = false;
		}
		await this.#sync();
	}

	async #work() {
		for (;;) {
			const res = await fetch('/api/jobs/next', { method: 'POST' }).catch(() => null);
			if (!res?.ok) return;
			const next: { idle?: true; id?: string; result?: ScreeningResult; error?: string } = await res.json();
			if (next.idle || !next.id) return;
			if (next.result) {
				this.status[next.id] = 'done';
				this.results[next.id] = next.result;
				delete this.errors[next.id];
				for (const listener of this.#listeners) listener(next.result);
			} else {
				this.status[next.id] = 'queued';
				this.errors[next.id] = next.error ?? 'failed';
			}
		}
	}
}

export const runner = new ScreeningRunner();
