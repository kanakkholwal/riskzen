import { defineConfig } from 'drizzle-kit';

// Decision (code): drizzle-kit only generates SQL; `cf d1 migrations apply` runs it, so no D1 HTTP token is needed.
export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'sqlite',
	verbose: true,
	strict: true
});
