import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema.ts';

let instance: ReturnType<typeof drizzle<typeof schema>> | undefined;

/** Lazy: `env` is not available while SvelteKit analyses routes at build time. */
export function getDb() {
	instance ??= drizzle(env.DB, { schema });
	return instance;
}
export { schema };
