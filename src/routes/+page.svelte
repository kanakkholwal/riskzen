<script lang="ts">
import Papa from 'papaparse';
import VerdictBadge from '#lib/components/screen/verdict-badge.svelte';
import { Button } from '#lib/components/ui/button/index.ts';
import { FileUpload, FileUploadDropzone } from '#lib/components/ui/file-upload/index.ts';
import { Progress } from '#lib/components/ui/progress/index.ts';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '#lib/components/ui/table/index.ts';
import { runner } from '#lib/jobs.svelte.ts';
import { resultCounts, whyLine } from '#lib/screening/memo.ts';
import { assessRisk, RATING_LABEL, type RiskRating } from '#lib/screening/risk.ts';
import { type Customer, customerSchema, type ScreeningResult } from '#lib/types.ts';
import { goto } from '$app/navigation';
import type { PageProps } from './$types';

type Row = {
	customer: Customer;
	/** new: imported, not yet queued. The rest mirror the job in D1. */
	status: 'new' | 'queued' | 'running' | 'done' | 'error';
	result?: ScreeningResult;
	error?: string;
};

let { data }: PageProps = $props();

let base = $state<Row[]>([]);
let notice = $state('');
let filter = $state<'all' | ScreeningResult['overall']>('all');

$effect.pre(() => {
	const done = new Set(data.results.map((r) => r.customer.id));
	base = [
		...data.pending
			.filter((c) => !done.has(c.id))
			.map((customer) => ({ customer, status: 'queued' as const })),
		...data.results.map((result) => ({ customer: result.customer, status: 'done' as const, result }))
	];
});

// The runner owns live status, so progress survives route changes and reloads.
const rows = $derived(
	base.map((r) => ({
		...r,
		status: (runner.status[r.customer.id] as Row['status'] | undefined) ?? r.status,
		result: runner.results[r.customer.id] ?? r.result,
		error: runner.errors[r.customer.id]
	}))
);
const results = $derived(rows.flatMap((r) => (r.result ? [r.result] : [])));
const unscreened = $derived(rows.filter((r) => r.status === 'new' || r.status === 'error'));
const inFlight = $derived(rows.filter((r) => r.status === 'running' || r.status === 'queued').length);
const running = $derived(runner.active || inFlight > 0);
const totals = $derived(
	results.map(resultCounts).reduce(
		(t, c) => ({
			alerts: t.alerts + c.alerts,
			ruledOut: t.ruledOut + c.ruledOut,
			media: t.media + (c.adverseMedia ? 1 : 0)
		}),
		{ alerts: 0, ruledOut: 0, media: 0 }
	)
);
const byOutcome = $derived({
	escalate: results.filter((r) => r.overall === 'escalate').length,
	likely_false_positive: results.filter((r) => r.overall === 'likely_false_positive').length,
	insufficient_evidence: results.filter((r) => r.overall === 'insufficient_evidence').length,
	clear: results.filter((r) => r.overall === 'clear').length
});
const riskMix = $derived(
	(['low', 'medium', 'high', 'prohibited'] as RiskRating[]).map((rating) => ({
		rating,
		count: results.filter((r) => assessRisk(r).rating === rating).length
	}))
);
const riskColor: Record<RiskRating, string> = {
	low: 'bg-success',
	medium: 'bg-warning',
	high: 'bg-destructive/70',
	prohibited: 'bg-destructive'
};
const visible = $derived(filter === 'all' ? rows : rows.filter((r) => r.result?.overall === filter));

/** Adds customers that are not on the board yet; already-screened ones keep their saved result. */
function importCsv(text: string) {
	const { data: raw } = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
	const known = new Set(base.map((r) => r.customer.id));
	let added = 0;
	let skipped = 0;
	for (const line of raw) {
		const clean = Object.fromEntries(
			Object.entries(line)
				.filter(([, v]) => v?.trim())
				.map(([k, v]) => [k, v.trim()])
		);
		const parsed = customerSchema.safeParse(clean);
		if (!parsed.success) {
			skipped++;
			continue;
		}
		if (known.has(parsed.data.id)) continue;
		known.add(parsed.data.id);
		base.unshift({ customer: parsed.data, status: 'new' });
		added++;
	}
	notice = `${added} new customers ready to screen${skipped ? `, ${skipped} rows skipped (need id and name)` : ''}.`;
}

async function loadDemo() {
	importCsv(await (await fetch('/demo-customers.csv')).text());
}

async function onFiles(files: File[]) {
	if (files[0]) importCsv(await files[0].text());
}

const screenNew = () => runner.enqueue(unscreened.map((r) => r.customer));
const rescreenAll = () => runner.enqueue(rows.map((r) => r.customer));

function open(row: Row) {
	if (row.result) goto(`/case/${encodeURIComponent(row.customer.id)}`);
}

const filters = [
	{ value: 'all', label: 'All' },
	{ value: 'escalate', label: 'Escalate' },
	{ value: 'insufficient_evidence', label: 'Needs info' },
	{ value: 'likely_false_positive', label: 'False positive' },
	{ value: 'clear', label: 'No match' }
] as const;
</script>

<svelte:head><title>Customers · RiskZen</title></svelte:head>

<div class="flex flex-col gap-6 px-6 py-6">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-tight">Customers</h1>
			<p class="text-sm text-muted-foreground">
				Screened against 175,000 sanctioned people and PEPs, resolved with Crustdata, cleared only on hard evidence.
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<Button variant="secondary" onclick={loadDemo} disabled={running}>Import demo portfolio</Button>
			<Button variant="outline" onclick={rescreenAll} disabled={running || !rows.length}>Re-screen all</Button>
			<Button onclick={screenNew} disabled={running || !unscreened.length}>
				{running ? 'Screening…' : `Screen ${unscreened.length} new`}
			</Button>
		</div>
	</header>

	<section aria-label="Summary" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Potential matches</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{totals.alerts}</p>
			<p class="text-xs text-muted-foreground">what a list matcher sends to analysts</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Escalated by RiskZen</p>
			<p class="font-mono text-3xl font-semibold text-destructive tabular-nums">{byOutcome.escalate}</p>
			<p class="text-xs text-muted-foreground">customers that need an analyst</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Discounted as false positives</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{totals.ruledOut}</p>
			<p class="text-xs text-muted-foreground">each with a cited contradiction</p>
		</div>
		<div class="rounded-xl bg-card p-4">
			<p class="text-sm text-muted-foreground">Adverse media</p>
			<p class="font-mono text-3xl font-semibold tabular-nums">{totals.media}</p>
			<p class="text-xs text-muted-foreground">customers with corroborated reports</p>
		</div>
	</section>

	{#if results.length}
		<section aria-label="Risk categories" class="flex flex-col gap-2 rounded-xl bg-card p-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<p class="text-sm font-medium">Customer Risk Rating mix (CRR, RBI risk categorisation)</p>
				<p class="text-xs text-muted-foreground">Sets due diligence depth and re-KYC every 10, 8 or 2 years</p>
			</div>
			<div class="flex h-2.5 overflow-hidden rounded-full bg-muted">
				{#each riskMix as m}
					{#if m.count}<div class={riskColor[m.rating]} style:width="{(m.count / results.length) * 100}%"></div>{/if}
				{/each}
			</div>
			<div class="flex flex-wrap gap-4 text-sm">
				{#each riskMix as m}
					<span class="flex items-center gap-1.5"
						><span class="size-2 rounded-full {riskColor[m.rating]}"></span>{RATING_LABEL[m.rating]}
						<span class="font-mono text-muted-foreground tabular-nums">{m.count}</span></span
					>
				{/each}
			</div>
		</section>
	{/if}

	{#if running}
		<div class="flex items-center gap-3">
			<Progress value={((rows.length - inFlight) / rows.length) * 100} class="flex-1" />
			<span class="font-mono text-xs text-muted-foreground tabular-nums">{inFlight} left</span>
			<span class="text-xs text-muted-foreground"
				>Crustdata allows 5 lookups a minute; cached customers return instantly.</span
			>
		</div>
	{/if}
	{#if notice}<p class="text-sm text-muted-foreground">{notice}</p>{/if}

	{#if !rows.length}
		<FileUpload files={[]} onFilesAdded={onFiles} accept=".csv,text/csv" multiple={false}>
			<FileUploadDropzone />
		</FileUpload>
		<p class="text-sm text-muted-foreground">CSV columns: id, type (person or company), name, dob, country, employer.</p>
	{:else}
		<section aria-label="Customer list" class="flex flex-col gap-3">
			<div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by outcome">
				{#each filters as f}
					<Button
						size="sm"
						variant={filter === f.value ? 'secondary' : 'ghost'}
						aria-pressed={filter === f.value}
						onclick={() => (filter = f.value)}
					>
						{f.label}
						<span class="font-mono text-xs text-muted-foreground tabular-nums"
							>{f.value === 'all' ? rows.length : byOutcome[f.value]}</span
						>
					</Button>
				{/each}
			</div>

			<Table>
				<TableHeader>
					<TableRow>
						<TableHead class="w-24">ID</TableHead>
						<TableHead>Customer</TableHead>
						<TableHead>Identity (Crustdata)</TableHead>
						<TableHead class="text-right">Potential matches</TableHead>
						<TableHead class="w-[28%]">Why</TableHead>
						<TableHead>CRR</TableHead>
						<TableHead class="w-40">Screening result</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{#each visible as row, i (`${row.customer.id}-${i}`)}
						{@const r = row.result}
						{@const n = r ? resultCounts(r) : null}
						<TableRow
							class={r ? 'cursor-pointer' : ''}
							onclick={() => open(row)}
							onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && open(row)}
							tabindex={r ? 0 : -1}
						>
							<TableCell class="font-mono text-xs text-muted-foreground">{row.customer.id}</TableCell>
							<TableCell>
								<p class="font-medium">{row.customer.name}</p>
								<p class="text-xs text-muted-foreground">
									{[row.customer.type === 'company' ? 'Company' : null, row.customer.employer, row.customer.country]
										.filter(Boolean)
										.join(' · ')}
								</p>
							</TableCell>
							<TableCell class="text-sm whitespace-normal">
								{#if r?.profile}
									{@const job = r.profile.roles.find((x) => x.current)}
									<p class="truncate">{job ? `${job.title ?? 'Role'} · ${job.company}` : r.profile.name}</p>
									<p class="truncate text-xs text-muted-foreground">{r.profile.location.raw ?? ''}</p>
								{:else if r}
									<span class="text-xs text-muted-foreground"
										>{r.decisions.length ? 'No confident match' : 'Not needed: no list match'}</span
									>
								{/if}
							</TableCell>
							<TableCell class="text-right font-mono tabular-nums whitespace-nowrap">
								{#if n}{n.alerts}{#if n.alerts}<span class="text-xs text-muted-foreground"> · {n.ruledOut} out</span>{/if}{:else}·{/if}
							</TableCell>
							<TableCell class="text-sm whitespace-normal text-muted-foreground">{r ? whyLine(r) : ''}</TableCell>
							<TableCell>
								{#if r}
									{@const risk = assessRisk(r)}
									<span
										class="text-sm font-medium"
										class:text-destructive={risk.rating === 'high' || risk.rating === 'prohibited'}
										class:text-warning-strong={risk.rating === 'medium'}
										title={risk.factors.map((f) => f.detail).join('; ')}>{RATING_LABEL[risk.rating]}</span
									>
								{/if}
							</TableCell>
							<TableCell>
								{#if row.status === 'running'}
									<span class="text-sm text-muted-foreground">Screening…</span>
								{:else if row.status === 'error'}
									<span class="text-sm text-destructive" title={row.error}>Failed, retry</span>
								{:else if row.status === 'queued'}
									<span class="text-sm text-muted-foreground">Queued</span>
								{:else if row.status === 'new'}
									<span class="text-sm text-muted-foreground">Not screened</span>
								{:else if r}
									<VerdictBadge verdict={r.overall} />
								{/if}
							</TableCell>
						</TableRow>
					{/each}
				</TableBody>
			</Table>
		</section>
	{/if}
</div>
