<script lang="ts">
import VerdictBadge from '#lib/components/screen/verdict-badge.svelte';
import { Badge } from '#lib/components/ui/badge/index.ts';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '#lib/components/ui/table/index.ts';
import type { PageProps } from './$types';

let { data }: PageProps = $props();
const m = $derived(data.metrics);
const pct = (x: { pass: number; total: number }) => (x.total ? Math.round((x.pass / x.total) * 100) : 0);
</script>

<svelte:head><title>Evals · RiskZen</title></svelte:head>

<div class="flex flex-col gap-6 px-6 py-6">
	<header>
		<h1 class="text-2xl font-semibold tracking-tight">Evals</h1>
		<p class="max-w-3xl text-sm text-pretty text-muted-foreground">
			Labelled cases scored against their latest saved screening, and a name-matching set run live on every load.
			Labels changed after seeing a result are marked revised, with the reason.
		</p>
	</header>

	<section aria-label="Metrics" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">True matches kept open</p>
			<p
				class="font-mono text-3xl font-semibold tabular-nums"
				class:text-destructive={m.trueMatchesKept.pass < m.trueMatchesKept.total}
			>
				{m.trueMatchesKept.pass}/{m.trueMatchesKept.total}
			</p>
			<p class="text-xs text-muted-foreground">must be 100%: a miss is a false negative</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Labelled namesakes discounted</p>
			<p
				class="font-mono text-3xl font-semibold tabular-nums"
				class:text-destructive={m.labelledNamesakes.pass < m.labelledNamesakes.total}
			>
				{m.labelledNamesakes.pass}/{m.labelledNamesakes.total}
			</p>
			<p class="text-xs text-muted-foreground">known errors, such as Vijay Shekhar Sharma vs PEP Vijay Sharma</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">All namesake hits discounted</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{pct(m.namesakesRuledOut)}%</p>
			<p class="text-xs text-muted-foreground">
				{m.namesakesRuledOut.pass} of {m.namesakesRuledOut.total}; the rest stay open for lack of evidence
			</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Name matcher</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{m.matcher.pass}/{m.matcher.total}</p>
			<p class="text-xs text-muted-foreground">alert and no-alert pairs, deterministic</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Cases passing</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{m.cases.pass}/{m.cases.total}</p>
			<p class="text-xs text-muted-foreground">every check on the case</p>
		</div>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-lg font-semibold">Labelled cases</h2>
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Case</TableHead>
					<TableHead class="w-[30%]">Why it is in the set</TableHead>
					<TableHead>Checks</TableHead>
					<TableHead class="w-40">Screening result</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{#each data.rows as row (row.customer.id)}
					<TableRow class="align-top">
						<TableCell>
							<a class="font-medium hover:underline" href="/case/{encodeURIComponent(row.customer.id)}">{row.customer.name}</a>
							<p class="font-mono text-xs text-muted-foreground">{row.customer.id}</p>
							{#if row.expect.labelled === 'revised'}
								<Badge size="sm" variant="warning" title={row.expect.revisedReason}>revised label</Badge>
							{/if}
						</TableCell>
						<TableCell class="text-sm whitespace-normal text-muted-foreground">
							{row.expect.note ?? ''}
							{#if row.expect.revisedReason}<p class="mt-1 text-xs">Revised: {row.expect.revisedReason}</p>{/if}
						</TableCell>
						<TableCell>
							<div class="flex flex-wrap gap-1.5">
								{#each row.checks as check}
									<Badge size="sm" variant={check.pass ? 'success' : 'destructive'}
										>{check.critical ? '★ ' : check.namesake ? '◇ ' : ''}{check.label}</Badge
									>
								{:else}
									<span class="text-sm text-muted-foreground">Not screened yet</span>
								{/each}
							</div>
						</TableCell>
						<TableCell>{#if row.result}<VerdictBadge verdict={row.result.overall} />{/if}</TableCell>
					</TableRow>
				{/each}
			</TableBody>
		</Table>
		<p class="text-xs text-muted-foreground">
			★ critical: the real listed person must never be discounted. ◇ labelled namesake: a known classification error that
			must stay fixed.
		</p>
	</section>

	<section class="flex flex-col gap-3">
		<h2 class="text-lg font-semibold">Name matcher</h2>
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Customer name</TableHead>
					<TableHead>List name</TableHead>
					<TableHead class="text-right">Score</TableHead>
					<TableHead>Expected</TableHead>
					<TableHead class="w-[34%]">Why</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{#each data.matcher as c, i (i)}
					<TableRow>
						<TableCell class="font-medium">{c.customer}</TableCell>
						<TableCell>{c.list}</TableCell>
						<TableCell class="text-right font-mono tabular-nums">{c.score.toFixed(2)}</TableCell>
						<TableCell>
							<Badge size="sm" variant={c.pass ? 'success' : 'destructive'}>{c.alert ? 'alert' : 'no alert'}</Badge>
						</TableCell>
						<TableCell class="text-sm whitespace-normal text-muted-foreground">{c.why}</TableCell>
					</TableRow>
				{/each}
			</TableBody>
		</Table>
	</section>
</div>
