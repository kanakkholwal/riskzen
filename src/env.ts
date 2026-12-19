import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';
import { building } from '$app/env';

const secret = building ? z.string().optional() : z.string().min(1);

export const variables = defineEnvVars({
	CRUSTDATA_API_KEY: { schema: secret, description: 'Crustdata API key (Bearer)' },
	MINIMAX_API_KEY: { schema: secret, description: 'MiniMax API key for the AI SDK provider' }
});
