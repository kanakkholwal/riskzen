import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'riskzen',
		compatibilityDate: '2026-12-01',
		compatibilityFlags: ['nodejs_compat'],
		observability: { enabled: true },
		env: {
			DB: bindings.d1({ name: 'riskzen', id: '823b97fe-7f2f-4feb-9956-d4922a9f4374' }),
			CRUSTDATA_API_KEY: bindings.secret(),
			MINIMAX_API_KEY: bindings.secret()
		}
	}
});
