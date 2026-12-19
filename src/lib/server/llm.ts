import { createMiniMax } from '@ai-sdk/minimax';
import { generateText, Output } from 'ai';
import type { z } from 'zod';
import { MINIMAX_API_KEY } from '$app/env/private';
import { cached } from './cache.ts';

const minimax = createMiniMax({ apiKey: () => MINIMAX_API_KEY ?? '' });
const MODEL = 'minimax-m3';

/**
 * Typed JSON from MiniMax, cached in D1.
 * Decision (product): `think` is on for adverse media, where shallow tagging marked accused directors as "mentioned".
 */
export function generateObject<T>(
	name: string,
	schema: z.ZodType<T>,
	system: string,
	prompt: string,
	{ think = false }: { think?: boolean } = {}
) {
	return cached(`llm:${MODEL}:${name}:${think ? 'think' : 'fast'}`, { system, prompt }, async () => {
		const { output } = await generateText({
			model: minimax(MODEL),
			system,
			prompt,
			output: Output.object({ schema }),
			maxRetries: 1,
			providerOptions: { minimax: { thinking: { type: think ? 'adaptive' : 'disabled' } } }
		});
		return output as T;
	});
}
