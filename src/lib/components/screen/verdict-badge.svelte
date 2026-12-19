<script lang="ts">
import { Badge } from '#lib/components/ui/badge/index.ts';
import { VERDICT_LABEL } from '#lib/screening/memo.ts';
import type { ScreeningResult } from '#lib/types.ts';

let { verdict }: { verdict: ScreeningResult['overall'] } = $props();

const variant = $derived(
	(
		{
			escalate: 'destructive',
			likely_false_positive: 'success',
			insufficient_evidence: 'secondary',
			clear: 'outline'
		} as const
	)[verdict]
);
</script>

<Badge {variant} dot>{VERDICT_LABEL[verdict]}</Badge>
