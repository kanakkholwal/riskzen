<script lang="ts">
import {
	CATEGORY_LABEL,
	IDENTITY_LABEL,
	ROLE_LABEL,
	STAGE_LABEL,
	TIER_LABEL
} from '#lib/screening/labels.ts';
import { ADVERSE_THRESHOLD, weightParts } from '#lib/screening/media-score.ts';
import type { MediaFinding } from '#lib/types.ts';

let { m }: { m: MediaFinding } = $props();
const w = $derived(weightParts(m));
const facts = $derived([
	{ label: 'Allegation', value: CATEGORY_LABEL[m.category] },
	{ label: "Customer's role", value: ROLE_LABEL[m.subjectRole] },
	{ label: 'Legal stage', value: STAGE_LABEL[m.legalStage] },
	{ label: 'Identity', value: IDENTITY_LABEL[m.identity] },
	{
		label: 'Corroboration',
		value: `${m.corroboration} ${m.corroboration === 1 ? 'publisher' : 'publishers'}`
	}
]);
</script>

<article class="flex flex-col gap-3 rounded-xl bg-card p-4">
	<header class="flex items-start gap-3">
		<span
			class="shrink-0 rounded-md px-2 py-0.5 font-mono text-sm font-semibold tabular-nums {m.adverse
				? 'bg-destructive/10 text-destructive'
				: 'bg-warning/15 text-warning-strong'}">{m.weight.toFixed(2)}</span
		>
		<div class="min-w-0">
			<a class="font-medium text-pretty hover:underline" href={m.url} target="_blank" rel="noreferrer">{m.title}</a>
			<p class="text-xs text-muted-foreground">{m.domain} · {TIER_LABEL[m.tier]}</p>
		</div>
	</header>

	<dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
		{#each facts as f}
			<div>
				<dt class="text-xs text-muted-foreground">{f.label}</dt>
				<dd class="text-sm">{f.value}</dd>
			</div>
		{/each}
	</dl>

	{#if m.quote}
		<blockquote class="border-l-2 border-border pl-3 text-sm text-pretty text-muted-foreground">“{m.quote}”</blockquote>
	{/if}

	<p class="font-mono text-xs text-muted-foreground tabular-nums">
		{w.stage.toFixed(2)} stage × {w.role.toFixed(2)} role × {w.tier.toFixed(2)} source × {w.corroboration.toFixed(2)} corroboration
		= {m.weight.toFixed(2)} · escalates at {ADVERSE_THRESHOLD}
	</p>
</article>
